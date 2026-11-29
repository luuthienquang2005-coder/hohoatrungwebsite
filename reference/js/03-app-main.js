(function(){
'use strict';
var $=function(id){return document.getElementById(id);};
function b64d(s){var b=atob(s),u=new Uint8Array(b.length);for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u;}
function start(C,HDR){
var LV=C.lv,GD=C.gia_dinh,V=C.v02;
var css=function(v){return getComputedStyle(window._cssEl||document.documentElement).getPropertyValue(v).trim();};
var f2=function(x){return (Math.round(x*100)/100).toFixed(2);},f1=function(x){return (Math.round(x*10)/10).toFixed(1);};
var vn=function(s){return String(s).replace('.',',');},m2=function(x){return vn(f2(x));},sgn=function(x){return (x>=0?'+':'')+m2(x);};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});};
var CHIP={'Thật':'real','Minh họa':'illu','Mô phỏng':'illu','Chưa có':'none'};
var chip=function(t){if(t==='Thật')return '';return '<span class="chip '+(CHIP[t]||'')+'">'+esc(t)+'</span>';};
var dmy=function(s){var p=s.split('-');return p[2]+'/'+p[1]+'/'+p[0];};
var DT={};C.dac_trung.forEach(function(d){DT[d.k]=d;});
$('tenho').textContent=C.name_en||C.ten;$('tbten').textContent=C.ten;$('appname').textContent=C.name||'Digital Twin';$('subt').innerHTML='Phiên bản nghiên cứu v'+esc(C.ver)+' ('+esc(C.built)+') · '+chip('Nội bộ').replace('chip ','chip bad ')+' · hỗ trợ quyết định, con người xác nhận · không dùng cho vận hành';
$('crsband').textContent='Hiển thị WGS84 (EPSG:4326). Gốc hồ sơ: '+C.crs+', đổi hệ bằng 7 tham số Bộ TN&MT. Nền © Esri.';

/* ---------- tham số và trạng thái ---------- */
var MNL=V.mn.last,Zlast=MNL[1];
var P0=Object.assign({},GD,{MNDBT:LV.MNDBT,MNC:LV.MNC,sill:LV.nguong,B:C.tran_B,zc:LV.day_cong,zfv:V.zfv,congOpen:false,hours:120});
var S={p:P0,src:'P1',fk:1,P:300,Zi:LV.MNDBT,cong:false,res:null,lib:null,dec:[]};
$('Zi').value=S.Zi;$('Zi').min=V.zfv.Z[0];$('Zi').max=LV.tcs;$('fkv').textContent='1,0';$('pv').textContent=S.P;
$('zilast').innerHTML='đo gần nhất '+dmy(MNL[0])+': <b class="num">'+sgn(Zlast)+'</b> <button class="btn sm" id="useLast">Dùng</button>';
var GK=['Flv','alpha','K','m','Qc'];
$('gd').innerHTML=GK.map(function(k){return '<label class="f"><span>'+esc(GD.ghi[k])+'</span><input type="number" step="any" data-k="'+k+'" value="'+GD[k]+'"></label>';}).join('')+'<p class="note">'+chip('Thật')+' Flv, α, m, Qc theo hồ sơ TKBVTC. '+chip('Minh họa')+' K (thời gian trễ mưa – dòng chảy) chưa hiệu chỉnh; chỉ ảnh hưởng nguồn mưa, không ảnh hưởng đường lũ thiết kế. Z–F–V: bảng đo 2023 (BC bồi lắng 2024).</p>';
$('gd').addEventListener('change',function(e){var k=e.target.dataset.k,v=parseFloat(e.target.value);if(k&&isFinite(v)&&v>0){S.p[k]=v;S.lib=null;update();}});

/* ---------- đầu vào: mưa hoặc lũ thiết kế ---------- */
var FC=C.fc,fcT0=new Date(FC.t0+':00+07:00'),fcNow=new Date(FC.fetched),iNow=Math.max(0,Math.floor((fcNow-fcT0)/3600000/FC.step));
var eraMax=C.era.rows.reduce(function(a,r){return r[1]>a[1]?r:a;});
var LU={P10:'Lũ P=10% (dẫn dòng)',P1:'Lũ thiết kế P=1%',P02:'Lũ kiểm tra P=0,2%',PMF:'Lũ cực hạn PMF'};
var isHyd=function(src){return !!LU[src];};
function fmtT(d){var p=function(n){return (n<10?'0':'')+n;},t=new Date(d.getTime()+7*3600000);return p(t.getUTCHours())+':'+p(t.getUTCMinutes())+' '+p(t.getUTCDate())+'/'+p(t.getUTCMonth()+1);}
function rain(src,fk,P){
  if(isHyd(src)){var h=V.lu[src],qm=Math.max.apply(null,h.Q)*fk;return {hyd:h,kq:fk,hours:48,lbl:LU[src]+' (lũ 1999 thu phóng, BC TNN 2014), đỉnh '+Math.round(qm)+' m³/s'+(fk!==1?' (× '+vn(f1(fk))+')':'')};}
  if(src==='fc'){var r=FC.p.slice(iNow).map(function(v){return v*fk;});return {r:r,step:FC.step,hours:Math.max(120,r.length*FC.step+24),tot:r.reduce(function(a,b){return a+b;},0),lbl:'dự báo Open-Meteo từ '+fmtT(new Date(fcT0.getTime()+iNow*FC.step*3600000))+(fk!==1?' × '+vn(f1(fk)):'')};}
  if(src==='era'){var e=eraMax[1]*fk;return {r:HTSIM.design(e),step:1,hours:120,tot:e,lbl:'tổng lượng 3 ngày ERA5 lớn nhất ('+eraMax[1]+' mm, '+eraMax[2].split('-').reverse().join('/')+'/'+eraMax[0]+')'+(fk!==1?' × '+vn(f1(fk)):'')+', phân bố theo mưa thiết kế'};}
  return {r:HTSIM.design(P*fk),step:1,hours:120,tot:P*fk,lbl:'mưa thiết kế 72 giờ, '+Math.round(P*fk)+' mm'};}
function sim(src,fk,P,Zi,cong){var ri=rain(src,fk,P),q=Object.assign({},S.p,{congOpen:cong,hours:ri.hours});
  if(ri.hyd){q.qin=ri.hyd;q.kq=ri.kq;q.dt=60;}var o=HTSIM.run(ri.r||[],ri.step||1,Zi,q);o.rin=ri;return o;}

/* ---------- KPI ---------- */
function kpis(){
  var r=S.res,f72=FC.p.slice(iNow,iNow+24).reduce(function(a,b){return a+b;},0),lab=isHyd(S.src)?'Mô phỏng':'Minh họa';
  var it=[['MNDBT',sgn(LV.MNDBT)+' m','Thật',DT['MNDBT'].nguon],['Đỉnh đập',sgn(LV.dinh)+' m','Thật',DT['Đỉnh đập (mặt đập)'].nguon+'. '+DT['Đỉnh đập (mặt đập)'].ghi],
   ['Mực nước đo gần nhất',sgn(Zlast)+' m','Thật','Sổ đo 07h00 ngày '+dmy(MNL[0])+'; nhập tay, chưa kết nối trực tuyến'],['Mưa 72 giờ tới',vn(f1(f72))+' mm','Thật','Open-Meteo, ảnh chụp '+fmtT(fcNow)],
   ['Mực nước đỉnh kịch bản',r?sgn(r.Zmax)+' m':'…',lab,isHyd(S.src)?'Lũ thiết kế qua Z–F–V 2023, tràn B=40 m, m=0,385':'Mưa – dòng chảy: K chưa hiệu chỉnh'],['Dư cao tới đỉnh đập',r?m2(LV.dinh-r.Zmax)+' m':'…',lab,'Đỉnh đập trừ mực nước đỉnh; không phải ngưỡng pháp lý']];
  var gzv={2:Zlast,4:r?r.Zmax:null};$('kpis').innerHTML=it.map(function(i,k){return '<div class="kpi" title="'+esc(i[3])+'"><div class="l">'+i[0]+' '+chip(i[2])+'</div><b>'+i[1]+'</b>'+(gzv[k]!=null?gauge(gzv[k]):'')+'</div>';}).join('');}
/* thước mực nước: từ MNDBT − 4 m tới đỉnh đập; xanh ≤ MNDBT, vàng tới MNLTK, đỏ phía trên (nhấp nháy khi ≥ MNLTK) */
function gzPos(z){var lo=LV.MNDBT-4,hi=LV.dinh+0.3;return Math.max(0,Math.min(100,(z-lo)/(hi-lo)*100));}
function gzCol(z){return z<=LV.MNDBT?'#2e7d32':z<LV.MNLTK?'#d08a10':'#c62828';}
function gauge(z){var a=gzPos(LV.MNDBT),b=gzPos(LV.MNLTK);return '<div class="gz'+(z>=LV.MNLTK?' hot':'')+'" style="--a:'+a+'%;--b:'+b+'%;--c:'+gzCol(z)+'" role="img" aria-label="Mực nước '+sgn(z)+' m so với MNDBT, MNLTK, đỉnh đập"><i style="width:'+gzPos(z)+'%"></i>'+
  [[LV.MNDBT,'MNDBT'],[LV.MNLTK,'MNLTK'],[LV.dinh,'Đỉnh']].map(function(p){return '<s style="left:'+gzPos(p[0])+'%" title="'+p[1]+' '+sgn(p[0])+'"></s>';}).join('')+'</div><div class="gzl"><span style="left:0;transform:none">'+sgn(LV.MNDBT-4)+'</span><span style="left:'+a+'%">MNDBT</span><span style="left:100%;transform:translateX(-100%)">Đỉnh</span></div>';}

/* ---------- biểu đồ ---------- */
function setup(cv){var r=cv.getBoundingClientRect(),d=window.devicePixelRatio||1;cv.width=Math.max(10,r.width*d);cv.height=Math.max(10,r.height*d);var x=cv.getContext('2d');x.setTransform(d,0,0,d,0,0);return {x:x,w:r.width,h:r.height};}
function hline(x,L,pw,Y,z,txt,col){x.strokeStyle=css(col);x.setLineDash([5,4]);x.beginPath();x.moveTo(L,Y(z));x.lineTo(L+pw,Y(z));x.stroke();x.setLineDash([]);x.fillStyle=css(col);x.fillText(txt,L+pw-x.measureText(txt).width-4,Y(z)-4);}
function drawZ(){
  var cv=$('chZ');if(!cv.offsetParent||!S.res)return;var o=setup(cv),x=o.x,W=o.w,H=o.h,r=S.res,L=40,R=34,T=34,B=24,pw=W-L-R,ph=H-T-B,hy=isHyd(S.src);x.clearRect(0,0,W,H);
  var tm=r.t[r.t.length-1]||1,zlo=Math.min(Math.floor(Math.min.apply(null,r.Z)-0.5),Math.floor(LV.MNDBT-1)),zhi=Math.max(LV.tcs+0.3,Math.max.apply(null,r.Z)+0.3);
  var qm=Math.max(10,Math.max.apply(null,hy?r.Qin:r.Qt)*1.1),rm=Math.max(5,Math.max.apply(null,r.R)*1.1);
  var X=function(t){return L+t/tm*pw;},Y=function(z){return T+(zhi-z)/(zhi-zlo)*ph;},YQ=function(q){return T+ph-q/qm*ph*(hy?0.9:0.45);};
  x.font='11px system-ui';x.lineWidth=1;
  for(var z=Math.ceil(zlo);z<=zhi;z++){x.strokeStyle=css('--line');x.beginPath();x.moveTo(L,Y(z));x.lineTo(L+pw,Y(z));x.stroke();x.fillStyle=css('--mute');x.fillText(z,6,Y(z)+4);}
  var st=tm>60?24:6;for(var t=0;t<=tm;t+=st)x.fillText(t+'h',X(t)-8,H-6);
  if(!hy){x.fillStyle=css('--water');x.globalAlpha=.35;var bw=Math.max(1,pw/r.t.length);r.t.forEach(function(t,i){x.fillRect(X(t),T,bw,r.R[i]/rm*ph*.35);});x.globalAlpha=1;}
  [[LV.MNDBT,'MNDBT = ngưỡng tràn '+sgn(LV.MNDBT),'--ok'],[LV.MNLTK,'MN lũ TK P=1% '+sgn(LV.MNLTK),'--mute'],[LV.dinh,'Đỉnh đập '+sgn(LV.dinh),'--bad'],[LV.tcs,'Tường chắn sóng '+sgn(LV.tcs),'--warn']].forEach(function(l){hline(x,L,pw,Y,l[0],l[1],l[2]);});
  if(hy){x.strokeStyle=css('--water');x.lineWidth=1.5;x.beginPath();r.t.forEach(function(t,i){i?x.lineTo(X(t),YQ(r.Qin[i])):x.moveTo(X(t),YQ(r.Qin[i]));});x.stroke();}
  x.strokeStyle=css('--warn');x.lineWidth=1.5;x.beginPath();r.t.forEach(function(t,i){i?x.lineTo(X(t),YQ(r.Qt[i])):x.moveTo(X(t),YQ(r.Qt[i]));});x.stroke();
  x.strokeStyle=css('--acc');x.lineWidth=2.5;x.beginPath();r.t.forEach(function(t,i){i?x.lineTo(X(t),Y(r.Z[i])):x.moveTo(X(t),Y(r.Z[i]));});x.stroke();
  x.fillStyle=css('--mute');x.fillText('Cao độ (m)',4,12);x.fillStyle=css('--warn');[0,0.5,1].forEach(function(k){var s=String(Math.round(qm*k));x.fillText(s,W-R+2,YQ(qm*k)+4);});var q='Q (m³/s, trục phải)';x.fillText(q,W-x.measureText(q).width-4,12);
  x.fillStyle=css('--acc');x.fillText('— mực nước',L,26);x.fillStyle=css('--warn');x.fillText('— Q tràn',L+72,26);x.fillStyle=css('--water');x.fillText(hy?'— Q đến':'▮ mưa',L+130,26);
  $('chNote').textContent='Đầu vào: '+r.rin.lbl+(r.rin.tot!=null?'; tổng '+Math.round(r.rin.tot)+' mm':'')+'. Cân bằng nước, tràn tự do B = 40 m, m = 0,385; Z–F–V đo 2023'+(hy?'.':'; mưa – dòng chảy α = 0,75, K chưa hiệu chỉnh.')+(r.over?' Mực nước vượt đỉnh bảng Z–F–V (45 m): thể tích ngoại suy.':'');}
function drawEra(){
  var cv=$('chEra');if(!cv.offsetParent)return;var o=setup(cv),x=o.x,W=o.w,H=o.h,rows=C.era.rows,L=30,T=8,pw=W-L-6,ph=H-26,mx=Math.ceil(eraMax[1]/100)*100,bw=pw/rows.length;x.clearRect(0,0,W,H);
  x.font='10px system-ui';for(var v=0;v<=mx;v+=100){var y=T+ph-v/mx*ph;x.fillStyle=css('--mute');x.fillText(v,2,y+3);x.strokeStyle=css('--line');x.beginPath();x.moveTo(L,y);x.lineTo(L+pw,y);x.stroke();}
  rows.forEach(function(r,i){var h=r[1]/mx*ph;x.fillStyle=r===eraMax?css('--warn'):css('--acc');x.fillRect(L+i*bw+1,T+ph-h,Math.max(1,bw-2),h);if(r[0]%5===0){x.fillStyle=css('--mute');x.fillText(r[0],L+i*bw-6,H-4);}});
  $('eraNote').textContent='Lưới tái phân tích ~25 km, thường thấp hơn mưa tại trạm. '+C.era.src+', lấy '+C.era.fetched.slice(0,10)+'.';}
/* chuỗi mực nước đo 1990–2025 */
var MN0=new Date(V.mn.t0+'T00:00:00Z').getTime(),MNY=[];(function(){for(var y=1990;y<=+MNL[0].slice(0,4);y++)MNY.push(y);})();
$('mny').innerHTML='<option value="">Toàn chuỗi 1990–'+MNL[0].slice(0,4)+'</option>'+MNY.slice().reverse().map(function(y){return '<option>'+y+'</option>';}).join('');
function drawMN(){
  var cv=$('chMN');if(!cv.offsetParent)return;var o=setup(cv),x=o.x,W=o.w,H=o.h,L=34,R=8,T=10,B=20,pw=W-L-R,ph=H-T-B,z=V.mn.z,y=$('mny').value;x.clearRect(0,0,W,H);
  var i0=0,i1=z.length-1;if(y){i0=Math.round((Date.UTC(+y,0,1)-MN0)/864e5);i1=Math.min(z.length-1,Math.round((Date.UTC(+y,11,31)-MN0)/864e5));}
  var zlo=24,zhi=44,X=function(i){return L+(i-i0)/(i1-i0)*pw;},Y=function(v){return T+(zhi-v)/(zhi-zlo)*ph;};
  x.font='10px system-ui';for(var v=zlo;v<=zhi;v+=4){x.strokeStyle=css('--line');x.beginPath();x.moveTo(L,Y(v));x.lineTo(L+pw,Y(v));x.stroke();x.fillStyle=css('--mute');x.fillText(v,4,Y(v)+3);}
  if(y){['T1','T3','T5','T7','T9','T11'].forEach(function(s,k){var d=Math.round((Date.UTC(+y,k*2,1)-MN0)/864e5);x.fillText(s,X(d),H-5);});}
  else for(var yy=1990;yy<=2025;yy+=5){var d=Math.round((Date.UTC(yy,0,1)-MN0)/864e5);x.fillText(yy,X(d)-10,H-5);}
  [[LV.MNDBT,'MNDBT','--ok'],[LV.MNC,'MNC','--warn'],[LV.MNLTK,'P=1%','--mute']].forEach(function(l){hline(x,L,pw,Y,l[0],l[1],l[2]);});
  x.strokeStyle=css('--acc');x.lineWidth=y?1.6:0.7;x.beginPath();var pen=false;for(var i=i0;i<=i1;i++){if(z[i]==null){pen=false;continue;}pen?x.lineTo(X(i),Y(z[i])):x.moveTo(X(i),Y(z[i]));pen=true;}x.stroke();
  var n=0,mx=-1,mi=99,miI=0,mxI=0;for(i=i0;i<=i1;i++)if(z[i]!=null){n++;if(z[i]>mx){mx=z[i];mxI=i;}if(z[i]<mi){mi=z[i];miI=i;}}
  var ds=function(i){var d=new Date(MN0+i*864e5);return d.getUTCDate()+'/'+(d.getUTCMonth()+1)+'/'+d.getUTCFullYear();};
  $('mnNote').innerHTML=chip('Thật')+' '+esc(V.mn.nguon)+'. '+(n?'Trong khoảng chọn: '+n+' ngày có số; cao nhất '+sgn(mx)+' m ('+ds(mxI)+'), thấp nhất '+sgn(mi)+' m ('+ds(miI)+').':'Không có số liệu.')+' Đoạn đứt là ngày thiếu số. Từ khoảng 2017 mực nước kiệt hiếm khi dưới +34 m (chế độ vận hành sau nâng cấp?).';}
$('mny').onchange=drawMN;
/* cân bằng nước tháng năm P=85% */
var TH=['T1','T2','T3','T4','T5','T6','T7','T8','T9','T10','T11','T12'];
$('cbm').innerHTML=TH.map(function(t,i){return '<option value="'+i+'"'+(i===+MNL[0].slice(5,7)-1?' selected':'')+'>'+t+'</option>';}).join('');$('cbz').value=Zlast;
function cbn(){var z=parseFloat($('cbz').value);if(!isFinite(z))return;z=Math.min(LV.MNDBT,Math.max(LV.MNC,z));
  var o=HTSIM.month(z,+$('cbm').value,S.p,V.p85),r=o.rows;
  $('cbt').innerHTML='<tr><th>Tháng</th><th>W đến</th><th>Nhu cầu</th><th>Cấp được</th><th>Xả thừa</th><th>Z cuối tháng</th></tr>'+r.map(function(x){return '<tr><td>'+TH[x.m-1]+'</td><td class="n">'+m2(x.W)+'</td><td class="n">'+m2(x.need)+'</td><td class="n'+(x.thieu>0.005?' bad':'')+'">'+m2(x.cap)+'</td><td class="n">'+(x.spill>0.005?m2(x.spill):'–')+'</td><td class="n">'+sgn(x.Z)+'</td></tr>';}).join('');
  $('cbr').innerHTML=(o.thieu>0.01?'<span class="chip bad">Thiếu nước</span> Tổng thiếu '+m2(o.thieu)+' triệu m³ trong năm P=85%.':'<span class="chip ok">Đủ nước</span> Năm P=85% từ mực nước này đáp ứng đủ nhu cầu; mực nước thấp nhất '+sgn(Math.min.apply(null,r.map(function(x){return x.Z;})))+' m.')+
   '<br><span class="note">Đơn vị triệu m³. W đến P=85% (năm đại biểu 1991), nhu cầu: nông nghiệp (BC TNN Bảng 4.9) + sinh hoạt 0,015 m³/s + công nghiệp 8.500 m³/ngày; bốc hơi tăng thêm theo tháng, thấm 1 % dung tích; không cấp dưới MNC. Không thay biểu đồ điều phối của QTVH.</span>';}
$('cbm').onchange=cbn;$('cbz').onchange=cbn;

/* ---------- cập nhật ---------- */
function ensureLib(){if(!S.lib){S.lib=HTSIM.library(S.p);var t=Date.now();S.rmse=HTSIM.rmse(S.lib,S.p,150);S.lib.rms=Date.now()-t;}}
function update(){
  var r=S.res=sim(S.src,S.fk,S.P,S.Zi,S.cong),hy=isHyd(S.src);
  $('res').innerHTML=[['Mực nước đỉnh',sgn(r.Zmax)+' m'],['Thời điểm đỉnh','sau '+(hy?vn(f1(r.tmax)):Math.round(r.tmax))+' h'+(S.src==='fc'?' ('+fmtT(new Date(fcNow.getTime()+r.tmax*3600000))+')':'')],
    [hy?'Q đến lớn nhất':'Q tràn lớn nhất',vn(f1(hy?r.Qinmax:r.Qtmax))+' m³/s'],hy?['Q tràn lớn nhất',vn(f1(r.Qtmax))+' m³/s']:['Dư cao tới đỉnh',m2(LV.dinh-r.Zmax)+' m'],['Nước đến',m2(r.Vin/1e6)+' tr.m³'],['Nước xả',m2(r.Vout/1e6)+' tr.m³']]
    .map(function(a){return '<div><span class="note">'+a[0]+'</span><b class="num">'+a[1]+'</b></div>';}).join('');
  if(hy){$('sur').innerHTML='Đường lũ thiết kế chạy trực tiếp mô hình vật lý (bước 60 s). Kiểm tra: lũ P=1% qua Z–F–V 2013 cho '+V.kiemtra[0][3]+' m / '+V.kiemtra[0][4]+' m³/s, thiết kế '+vn(V.kiemtra[0][1])+' m / '+vn(V.kiemtra[0][2])+' m³/s.';}
  else{ensureLib();var Pin=S.src==='design'?S.P*S.fk:(S.src==='era'?eraMax[1]*S.fk:null);
  if(Pin!==null){var t0=performance.now(),sg=HTSIM.surrogate(S.lib,Pin,S.Zi),tq=performance.now()-t0;
    $('sur').innerHTML='Kết quả nhanh <b class="num">'+sgn(sg.z)+' m</b> trong '+tq.toFixed(2)+' ms · RMSE '+vn(f1(S.rmse*100))+' cm so với mô hình vật lý (150 điểm thử) · thư viện '+S.lib.Z.length*S.lib.P.length+' kịch bản, '+S.lib.ms+' ms · '+(sg.ood?'<span class="chip bad">ngoài miền: dùng mô hình vật lý</span>':'<span class="chip ok">trong miền</span>');}
  else $('sur').innerHTML='Chuỗi mưa dự báo không thuộc thư viện mưa thiết kế: <span class="chip warn">ngoài miền</span>, kết quả lấy từ mô hình vật lý. RMSE thư viện '+vn(f1(S.rmse*100))+' cm.';}
  var ov=r.Zmax>LV.MNDBT+0.005,top=r.Zmax>LV.dinh;
  $('rec').innerHTML='<p>'+(top?'<span class="chip bad">Vượt đỉnh đập</span> Mực nước đỉnh '+sgn(r.Zmax)+' m cao hơn mặt đập '+sgn(LV.dinh)+' m. ':'')+(ov?'<span class="chip warn">Tràn xả</span> Theo kịch bản, mực nước vượt MNDBT và tràn tự do xả về hạ du, Q lớn nhất khoảng '+Math.round(r.Qtmax)+' m³/s. Thông báo hạ du thực hiện theo QTVH và phương án ứng phó hạ du (chưa có trong hệ thống).'
    :'<span class="chip ok">Dưới MNDBT</span> Theo kịch bản, mực nước đỉnh không vượt MNDBT, tràn không xả.')+'</p><p class="note">Cấp báo động: chưa có văn bản pháp lý (QTVH, PA hạ du); hệ thống không tự đặt ngưỡng.</p>';
  $('capok').disabled=!ov;if(!$('cap').hidden)$('cap').textContent=cap();
  kpis();drawZ();matrix();if($('wzmax').dataset.follow)setWZ(r.Zmax);}
function matrix(){
  var ks=[0.6,1,1.6],cols=[[S.Zi,false,'Z₀ '+m2(S.Zi)+', cống đóng'],[S.Zi,true,'Z₀ '+m2(S.Zi)+', cống mở'],[LV.MNDBT,false,'Z₀ = MNDBT, cống đóng']];
  var h='<tr><th>'+(isHyd(S.src)?'Lũ':'Mưa')+'</th>'+cols.map(function(c){return '<th>'+c[2]+'</th>';}).join('')+'</tr>';
  ks.forEach(function(k){h+='<tr><th>× '+vn(f1(k))+'</th>';cols.forEach(function(c){var r=sim(S.src,S.fk*k,S.P,c[0],c[1]),hi=(k===1&&c[0]===S.Zi&&c[1]===S.cong)?' class="hi"':'';
    h+='<td'+hi+'><b class="num">'+sgn(r.Zmax)+'</b><br><span class="note num">'+Math.round(r.Qtmax)+' m³/s · '+(isHyd(S.src)?vn(f1(r.tmax)):Math.round(r.tmax))+' h</span></td>';});h+='</tr>';});$('mx').innerHTML=h;}
function cap(){var r=S.res,now=new Date(),id='HT-TWIN-'+now.toISOString().replace(/[-:.TZ]/g,'').slice(0,14);
  return '<?xml version="1.0" encoding="UTF-8"?>\n<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">\n <identifier>'+id+'</identifier>\n <sender>hoatrung-twin.nghien-cuu</sender>\n <sent>'+now.toISOString().slice(0,19)+'+00:00</sent>\n <status>Exercise</status>\n <msgType>Alert</msgType>\n <scope>Restricted</scope>\n <restriction>Diễn tập nội bộ nhóm nghiên cứu</restriction>\n <info>\n  <language>vi-VN</language>\n  <category>Met</category>\n  <event>Hồ chứa xả tràn</event>\n  <urgency>Expected</urgency>\n  <severity>Unknown</severity>\n  <certainty>Possible</certainty>\n  <headline>[DIỄN TẬP] Dự kiến tràn xả, Q đỉnh khoảng '+Math.round(r.Qtmax)+' m3/s</headline>\n  <description>'+esc(r.rin.lbl)+'. Mực nước đỉnh '+f2(r.Zmax)+' m so với MNDBT '+f2(LV.MNDBT)+' m. Kết quả mô hình nghiên cứu. Cấp báo động: chưa có văn bản.</description>\n  <area>\n   <areaDesc>Hạ du tràn xả lũ (vùng hạ du chính thức: chưa có)</areaDesc>\n   <polygon>'+C.foot.tran.map(function(p){return p[0].toFixed(5)+','+p[1].toFixed(5);}).join(' ')+'</polygon>\n  </area>\n </info>\n</alert>';}
$('capb').onclick=function(){var c=$('cap');c.hidden=!c.hidden;if(!c.hidden)c.textContent=cap();};
$('capok').onclick=function(){logD('Xác nhận phát bản tin CAP (diễn tập)');};
$('ok').onclick=function(){logD($('rec').firstChild.textContent);};
function logD(txt){var r=S.res;S.dec.unshift({t:fmtT(new Date()),sc:r.rin.lbl+'; Z₀ '+f2(S.Zi)+'; cống '+(S.cong?'mở':'đóng'),z:f2(r.Zmax),txt:txt});
  $('dlog').innerHTML=S.dec.map(function(d){return '<div style="border-bottom:1px solid var(--line);padding:3px 0"><b>'+d.t+'</b> · Người vận hành (demo) · Zmax '+vn(d.z)+' m<br>'+esc(d.sc)+'<br><span class="note">'+esc(d.txt)+'</span></div>';}).join('');}
$('hoi').innerHTML=C.HOI.map(function(q){var c=/một phần/.test(q[1])?'warn':/Không áp/.test(q[1])?'':'none';return '<div class="q"><span>'+esc(q[0])+'</span><span class="chip '+c+'">'+esc(q[1])+'</span><span class="note">'+esc(q[2])+'</span></div>';}).join('');

function syncUI(){var hy=isHyd(S.src);$('P').closest('label').hidden=S.src!=='design';$('fk').closest('label').querySelector('span').firstChild.textContent=hy?'Hệ số lưu lượng lũ ':S.src==='design'?'Hệ số ':'Hệ số mưa ';}
$('src').onchange=function(){S.src=this.value;syncUI();update();};
$('fk').oninput=function(){S.fk=parseFloat(this.value);$('fkv').textContent=vn(f1(S.fk));update();};
$('P').oninput=function(){S.P=parseFloat(this.value);$('pv').textContent=S.P;update();};
$('Zi').onchange=function(){var v=parseFloat(this.value);if(isFinite(v)){S.Zi=Math.min(LV.tcs,Math.max(V.zfv.Z[0]+0.1,v));this.value=S.Zi;update();}};
$('useLast').onclick=function(){S.Zi=Zlast;$('Zi').value=Zlast;update();};
$('cong').onchange=function(){S.cong=this.value==='1';update();};

/* ---------- WebGIS ---------- */
function MI(){var e=$('mapinfo');e.classList.add('on');return e;}
/* ===================== WebGIS: lớp nền nội bộ (ảnh UAV, địa hình, đồng mức, mặt nước), công trình, công cụ đo / trắc dọc / xuất GeoJSON ===================== */
var map,LY,GS={};
var AF=V.gis.aff;
function l2g(x,y){return [AF.lat[0]*x+AF.lat[1]*y+AF.lat[2],AF.lon[0]*x+AF.lon[1]*y+AF.lon[2]];}
function g2l(lat,lon){return [AF.x[0]*lon+AF.x[1]*lat+AF.x[2],AF.y[0]*lon+AF.y[1]*lat+AF.y[2]];}
function gxy(v){var s=v.toFixed(2).split('.');return s[0].replace(/\B(?=(\d{3})+(?!\d))/g,'.')+','+s[1];}
/* cao độ theo quy tắc ghép của màn 3D: DEM 50 m trên thân đập, DEM 31/10 ở chỗ khác */
function gZ(x,y){if(!Ze)decodeDEM();if(!ZP)decodeP5();var z5=p5Z(x,y),c=(x-DEM.x0)/DX,r=(DEM.y0-y)/DX,c0=Math.floor(c),r0=Math.floor(r),z3=NaN,wet=false;
  if(c0>=0&&r0>=0&&c0<NX-1&&r0<NY-1){var a=c-c0,b=r-r0,i=r0*NX+c0;wet=!!Wf[Math.round(r)*NX+Math.round(c)];z3=(1-a)*(1-b)*Ze[i]+a*(1-b)*Ze[i+1]+(1-a)*b*Ze[i+NX]+a*b*Ze[i+NX+1];}
  if(!isNaN(z5)){if(projAxis(x,y).o>=-4)return {z:z5,s:'DEM 50 m'};if(!isNaN(z3)&&!wet&&Math.abs(z5-z3)<=1)return {z:z5,s:'DEM 50 m'};}
  return {z:z3,s:wet?'mặt nước lúc bay 31/10':'DEM 31/10',wet:wet};}
/* vẽ một lưới cục bộ (x0,y0 góc trên trái, bước d) lên ảnh phủ WGS84 bằng phép affine; trả L.imageOverlay */
function warpOverlay(src,x0,y0,d,pxm,opt){var W=src.width,H=src.height,cs=[[x0,y0],[x0+W*d,y0],[x0,y0-H*d],[x0+W*d,y0-H*d]].map(function(p){return l2g(p[0],p[1]);});
  var la0=Math.min.apply(null,cs.map(function(p){return p[0];})),la1=Math.max.apply(null,cs.map(function(p){return p[0];})),lo0=Math.min.apply(null,cs.map(function(p){return p[1];})),lo1=Math.max.apply(null,cs.map(function(p){return p[1];}));
  var mx=(lo1-lo0)*111320*Math.cos(la0*Math.PI/180),my=(la1-la0)*110574,Wt=Math.min(4096,Math.round(mx/pxm)),Ht=Math.min(4096,Math.round(my/pxm)),dlo=(lo1-lo0)/Wt,dla=(la1-la0)/Ht;
  var c=document.createElement('canvas');c.width=Wt;c.height=Ht;var g=c.getContext('2d');g.imageSmoothingEnabled=opt&&opt.nearest?false:true;
  /* điểm ảnh nguồn (i,j) -> x=x0+i d, y=y0-j d -> lon,lat -> điểm ảnh đích */
  var A1=AF.lon[0]*d/dlo,B1=-AF.lon[1]*d/dlo,C1=(AF.lon[0]*x0+AF.lon[1]*y0+AF.lon[2]-lo0)/dlo,A2=-AF.lat[0]*d/dla,B2=AF.lat[1]*d/dla,C2=(la1-(AF.lat[0]*x0+AF.lat[1]*y0+AF.lat[2]))/dla;
  g.setTransform(A1,A2,B1,B2,C1,C2);g.drawImage(src,0,0);
  var url=c.toDataURL(opt&&opt.jpg?'image/jpeg':'image/png',0.85);return {url:url,b:[[la0,lo0],[la1,lo1]]};}
function imgOv(o,op,pane){return L.imageOverlay(o.url,o.b,{opacity:op==null?1:op,interactive:false,pane:pane||'gBase'});}
/* lưới cao độ 2 m cho địa hình / đồng mức (tính một lần) */
function zGrid(){if(GS.zg)return GS.zg;var d=2,x0=DEM.x0,y0=DEM.y0,nx=Math.floor(NX*DX/d),ny=Math.floor(NY*DX/d),Z=new Float32Array(nx*ny),wt=new Uint8Array(nx*ny);
  for(var r=0;r<ny;r++)for(var c=0;c<nx;c++){var q=gZ(x0+(c+.5)*d,y0-(r+.5)*d);Z[r*nx+c]=q.z;wt[r*nx+c]=q.wet?1:0;}GS.zg={d:d,x0:x0,y0:y0,nx:nx,ny:ny,Z:Z,wt:wt};return GS.zg;}
function hyp(z){var s=[[20,[46,94,78]],[30,[96,140,86]],[37,[156,178,108]],[42,[214,200,140]],[50,[196,150,104]],[70,[160,120,100]],[100,[230,225,220]]];for(var i=1;i<s.length;i++)if(z<=s[i][0]){var t=(z-s[i-1][0])/(s[i][0]-s[i-1][0]);return s[i-1][1].map(function(v,k){return v+(s[i][1][k]-v)*Math.max(0,t);});}return s[s.length-1][1];}
function terrainOv(G0){var G=G0||zGrid(),c=document.createElement('canvas');c.width=G.nx;c.height=G.ny;var g=c.getContext('2d'),im=g.createImageData(G.nx,G.ny),D=im.data;
  for(var r=1;r<G.ny-1;r++)for(var k=1;k<G.nx-1;k++){var i=r*G.nx+k,z=G.Z[i];if(isNaN(z))continue;var dzx=((G.Z[i+1]||z)-(G.Z[i-1]||z))/(2*G.d)*2,dzy=((G.Z[i-G.nx]||z)-(G.Z[i+G.nx]||z))/(2*G.d)*2;
    var sh=Math.max(0,(-dzx*-0.6+-dzy*0.6+1)/Math.sqrt(dzx*dzx+dzy*dzy+1)/Math.sqrt(1.72)),col=G.wt[i]?[120,170,210]:hyp(z),f=0.45+0.75*sh,o=i*4;
    D[o]=Math.min(255,col[0]*f);D[o+1]=Math.min(255,col[1]*f);D[o+2]=Math.min(255,col[2]*f);D[o+3]=255;}
  g.putImageData(im,0,0);return warpOverlay(c,G.x0,G.y0,G.d,1.6,{jpg:false});}
function contourOv(G0){var G=G0||zGrid(),S=3,c=document.createElement('canvas');c.width=G.nx*S;c.height=G.ny*S;var g=c.getContext('2d');g.lineCap='round';
  var seg=function(z1,z2,a,b,lv){return (lv-z1)/(z2-z1);};
  for(var r=0;r<G.ny-1;r++)for(var k=0;k<G.nx-1;k++){var i=r*G.nx+k,a=G.Z[i],b=G.Z[i+1],cc=G.Z[i+G.nx+1],dd=G.Z[i+G.nx];if(isNaN(a)||isNaN(b)||isNaN(cc)||isNaN(dd))continue;if(G.wt[i]&&G.wt[i+1]&&G.wt[i+G.nx]&&G.wt[i+G.nx+1])continue;
    var lo=Math.min(a,b,cc,dd),hi=Math.max(a,b,cc,dd);for(var lv=Math.ceil(lo);lv<=hi;lv++){if(lv===lo)continue;var P=[];
      if((a-lv)*(b-lv)<0)P.push([k+seg(a,b,0,0,lv),r]);if((b-lv)*(cc-lv)<0)P.push([k+1,r+seg(b,cc,0,0,lv)]);if((dd-lv)*(cc-lv)<0)P.push([k+seg(dd,cc,0,0,lv),r+1]);if((a-lv)*(dd-lv)<0)P.push([k,r+seg(a,dd,0,0,lv)]);
      if(P.length<2)continue;var maj=lv%5===0;g.strokeStyle=maj?'rgba(90,50,20,.95)':'rgba(120,80,40,.6)';g.lineWidth=maj?2.2:1;g.beginPath();g.moveTo((P[0][0]+.5)*S,(P[0][1]+.5)*S);g.lineTo((P[1][0]+.5)*S,(P[1][1]+.5)*S);
      if(P.length===4){g.moveTo((P[2][0]+.5)*S,(P[2][1]+.5)*S);g.lineTo((P[3][0]+.5)*S,(P[3][1]+.5)*S);}g.stroke();}}
  return warpOverlay(c,G.x0,G.y0,G.d/S,0.8);}
function orthoOv(o,pxm,cb){var im=new Image();im.onload=function(){cb(warpOverlay(im,o.x0,o.y0,o.dx,pxm,{jpg:true}));};im.src='data:image/jpeg;base64,'+o.b64;}
function flightWaterOv(){if(!Ze)decodeDEM();var c=document.createElement('canvas');c.width=NX;c.height=NY;var g=c.getContext('2d'),im=g.createImageData(NX,NY),D=im.data;
  for(var i=0;i<NX*NY;i++)if(Wf[i]){D[i*4]=30;D[i*4+1]=110;D[i*4+2]=200;D[i*4+3]=170;}g.putImageData(im,0,0);return warpOverlay(c,DEM.x0-DX/2,DEM.y0+DX/2,DX,2,{nearest:true});}
function floodOv(z){if(!Ze)decodeDEM();var n=waterMask(z),c=document.createElement('canvas');c.width=NX;c.height=NY;var g=c.getContext('2d'),im=g.createImageData(NX,NY),D=im.data;
  for(var i=0;i<NX*NY;i++)if(MASK[i]){var rr=(i/NX)|0,cc=i-rr*NX,edge=(cc>0&&!MASK[i-1])||(cc<NX-1&&!MASK[i+1])||(rr>0&&!MASK[i-NX])||(rr<NY-1&&!MASK[i+NX]);
    if(edge){D[i*4]=0;D[i*4+1]=60;D[i*4+2]=160;D[i*4+3]=255;}else{D[i*4]=30;D[i*4+1]=120;D[i*4+2]=220;D[i*4+3]=200;}}g.putImageData(im,0,0);GS.fA=n*DX*DX/1e6;return warpOverlay(c,DEM.x0-DX/2,DEM.y0+DX/2,DX,2,{nearest:true});}
function diffOv(){var L23=V.las23,c=document.createElement('canvas');c.width=L23.nx;c.height=L23.ny;var g=c.getContext('2d'),im=g.createImageData(L23.nx,L23.ny),D=im.data;
  for(var r=0;r<L23.ny;r++)for(var k=0;k<L23.nx;k++){var x=L23.x0+k*L23.dx,y=L23.y0-r*L23.dx,a=z23(x,y);if(isNaN(a))continue;var q=gZ(x,y);if(isNaN(q.z)||q.wet)continue;var d=Math.max(-2,Math.min(2,q.z-a)),o=(r*L23.nx+k)*4,t=Math.abs(d)/2;
    if(Math.abs(d)<0.15){D[o]=235;D[o+1]=235;D[o+2]=225;}else if(d>0){D[o]=255-t*40;D[o+1]=235-t*170;D[o+2]=220-t*190;}else{D[o]=225-t*190;D[o+1]=235-t*130;D[o+2]=255-t*20;}D[o+3]=200;}
  g.putImageData(im,0,0);return warpOverlay(c,L23.x0-L23.dx/2,L23.y0+L23.dx/2,L23.dx,1,{nearest:true});}
/* DEM 2023 toàn vùng (lưới 3 m, gzip) */
function load23w(cb){if(GS.g23){cb(GS.g23);return;}var W=V.las23w;new Response(new Blob([b64d(W.gz)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(function(b){var u=new Uint16Array(b),Z=new Float32Array(u.length);
  for(var i=0;i<u.length;i++)Z[i]=u[i]===0?NaN:(u[i]-2)/50+10;window.Z23W=Z;if(W.fi)new Response(new Blob([b64d(W.fi)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(function(q){window.Z23F=new Uint8Array(q);});GS.g23={d:W.dx,x0:W.x0-W.dx/2,y0:W.y0+W.dx/2,nx:W.nx,ny:W.ny,Z:Z,wt:new Uint8Array(u.length)};cb(GS.g23);});}
/* mặt bằng công trình từ mô hình 3D (mặt nhìn từ trên) */
function planOv(cb){var RV=V.revit;if(typeof DecompressionStream==='undefined'){cb(null);return;}
  new Response(new Blob([b64d(RV.b64)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(function(buf){var q=new Int16Array(buf),k=RV.q,x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
    for(var i=0;i<q.length;i+=3){var x=q[i]*k,y=q[i+1]*k;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}x0-=2;y1+=2;var d=0.35,W=Math.ceil((x1-x0+4)/d),H=Math.ceil((y1-y0+4)/d),c=document.createElement('canvas');c.width=W;c.height=H;var g=c.getContext('2d');
    var L=[];RV.meshes.forEach(function(m){for(var t=m.o;t<m.o+m.n;t+=3){var a=t*3,ux=(q[a+3]-q[a])*k,uy=(q[a+4]-q[a+1])*k,uz=(q[a+5]-q[a+2])*k,vx=(q[a+6]-q[a])*k,vy=(q[a+7]-q[a+1])*k,vz=(q[a+8]-q[a+2])*k,nz=ux*vy-uy*vx,nn=Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,nz);
      if(nn<1e-9||Math.abs(nz)/nn<0.2)continue;L.push([(q[a+2]+q[a+5]+q[a+8])*k/3,a,m.c,Math.abs(nz)/nn]);}});L.sort(function(p,r){return p[0]-r[0];});
    L.forEach(function(e){var a=e[1],f=0.72+0.28*e[3];g.fillStyle='rgb('+Math.round(e[2][0]*f)+','+Math.round(e[2][1]*f)+','+Math.round(e[2][2]*f)+')';g.strokeStyle=g.fillStyle;g.lineWidth=.6;g.beginPath();
      for(var v=0;v<3;v++){var X=(q[a+v*3]*k-x0)/d,Y=(y1-q[a+v*3+1]*k)/d;v?g.lineTo(X,Y):g.moveTo(X,Y);}g.closePath();g.fill();g.stroke();});
    cb(warpOverlay(c,x0,y1,d,0.35));});}

function initMap(){
  if(map)return;map=L.map('map',{preferCanvas:true,maxZoom:22}).setView(C.origin,15);[['gBase',240],['gTerr',250],['gMid',300],['gFlood',330],['gPlan',360]].forEach(function(p){map.createPane(p[0]).style.zIndex=p[1];map.getPane(p[0]).style.pointerEvents='none';});
  var E='https://server.arcgisonline.com/ArcGIS/rest/services/',B={'Ảnh vệ tinh (Esri)':L.tileLayer(E+'World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:22,maxNativeZoom:19,attribution:'Ảnh nền © Esri'}),
   'Bản đồ đường (Esri)':L.tileLayer(E+'World_Street_Map/MapServer/tile/{z}/{y}/{x}',{maxZoom:22,maxNativeZoom:19,attribution:'Nền © Esri'}),'Không nền (ngoại tuyến)':L.layerGroup()};
  var inF=false;try{inF=window.self!==window.top;}catch(e){inF=true;}(inF?B['Không nền (ngoại tuyến)']:B['Ảnh vệ tinh (Esri)']).addTo(map);L.control.layers(B,null,{position:'topright'}).addTo(map);L.control.scale({imperial:false}).addTo(map);
  var fails=0;Object.keys(B).forEach(function(k){B[k].on&&B[k].on('tileerror',function(){if(++fails===6&&map.hasLayer(B[k])){map.removeLayer(B[k]);B['Không nền (ngoại tuyến)'].addTo(map);$('mapinfo').textContent='Không tải được nền bản đồ trực tuyến, đã chuyển sang "Không nền"; các lớp UAV vẫn hiện vì nằm sẵn trong tệp.';}});});
  var H=C.HK7,G=V.gis,lbl=function(p,t,cls){return L.marker(p,{icon:L.divIcon({className:'lbl'+(cls?' '+cls:''),html:t,iconSize:null}),interactive:false});};
  var hkT='<b>Hố khoan HK7</b> '+chip('Thật')+' cao độ miệng '+sgn(H.z)+' m; khoan '+esc(H.ngay)+'; mực nước ngầm sâu '+vn(H.mnn)+' m.<br>'+H.lop.map(function(l){return vn(l[0])+'–'+vn(l[1])+' m: '+esc(l[2]);}).join('<br>');
  var coc=L.layerGroup(G.coc_dem.map(function(c){return L.layerGroup([L.circleMarker([c[2],c[3]],{radius:3,color:'#b3261e',weight:1,fillOpacity:1}).bindTooltip(c[0]+' · K0+'+vn(f1(c[1]))),lbl([c[2],c[3]],c[0])]);}));
  var qtl=L.layerGroup(G.qt_dem.map(function(q){return L.circleMarker([q[2],q[3]],{radius:/Giếng/.test(q[1])?5:6,color:'#fff',weight:2,fillColor:/Giếng/.test(q[1])?'#6a1b9a':'#0f6e74',fillOpacity:1}).bindTooltip(q[0]+' · '+esc(q[1]));}));
  var ca=V.revit.cong_ax,cong=L.polyline([l2g(ca[0][0],ca[0][1]),l2g(ca[1][0],ca[1][1])],{color:'#c62828',weight:3,dashArray:'6 4'});
  var nh=L.layerGroup(V.nhan.filter(function(n){return /cống|tràn|nhà|suối|đường|đập/i.test(n.t);}).map(function(n){var p=l2g(n.p[0],n.p[1]);return lbl(p,esc(n.t.charAt(0).toUpperCase()+n.t.slice(1).toLowerCase()),'lblw');}));
  GS.secG=L.layerGroup();GS.wfl=L.layerGroup();GS.fl=L.layerGroup();
  var raster=function(build){var g=L.layerGroup();g.build=build;return g;};
  LY=[
   {h:'Ảnh và địa hình UAV (nằm sẵn trong tệp, xem được khi không có mạng)'},
   {n:'Ảnh trực giao UAV 31/10/2026',s:'Thật',c:'Nội bộ',on:true,l:raster(function(g,done){orthoOv(V.ortho,0.9,function(o){g.addLayer(imgOv(o));orthoOv(V.ortho50,0.45,function(o2){g.addLayer(imgOv(o2));done();});});}),t:'<b>Ảnh trực giao</b> '+chip('Thật')+' '+esc(V.ortho.nguon)+'; khu thân đập '+esc(V.ortho50.nguon)+'.'},
   {n:'Địa hình: bóng đổ + màu theo cao độ',s:'Thật',c:'Nội bộ',on:false,l:raster(function(g,done){g.addLayer(imgOv(terrainOv(),.9,'gTerr'));done();}),t:'<b>Địa hình</b> '+chip('Thật')+' Lưới 2 m lấy từ DEM 50 m (thân đập) và DEM 31/10 (lòng hồ), +0,7 m về hệ thuyết minh. Nắng chiếu từ tây bắc. Xanh nhạt: mặt nước lúc bay (không có đáy).'},
   {n:'Đường đồng mức 1 m (đậm mỗi 5 m)',s:'Thật',c:'Nội bộ',on:true,l:raster(function(g,done){g.addLayer(imgOv(contourOv(),1,'gMid'));done();}),t:'<b>Đồng mức</b> '+chip('Thật')+' Vạch từ lưới cao độ 2 m (DEM 50 m + DEM 31/10, +0,7 m). DEM UAV là mặt trên cùng nên đồng mức đi qua cả tán cây; vùng mặt nước lúc bay không vẽ.'},
   {h:'Địa hình 2023 (bóc địa hình, đo trước khi bay UAV)'},
   {n:'Địa hình 2023: bóng đổ + màu theo cao độ',s:'Thật',c:'Nội bộ',on:false,l:raster(function(g,done){load23w(function(G){g.addLayer(imgOv(terrainOv(G),.95,'gTerr'));done();});}),t:'<b>Địa hình 2023</b> '+chip('Thật')+' '+esc(V.las23w.nguon)+'. Đây là mặt đất (đã lọc cây), khác DEM UAV 2026 là mặt trên cùng.'},
   {n:'Đường đồng mức 2023 (1 m, đậm mỗi 5 m)',s:'Thật',c:'Nội bộ',on:false,l:raster(function(g,done){load23w(function(G){g.addLayer(imgOv(contourOv(G),1,'gMid'));done();});}),t:'<b>Đồng mức 2023</b> '+chip('Thật')+' Vạch từ lưới 3 m của đám mây điểm bóc địa hình 2023 (+0,7 m). Mặt đất thật nên đồng mức trơn hơn đồng mức UAV.'},
   {h:'Mặt nước'},
   {n:'Mặt nước lúc bay 31/10 (+'+m2(DEM.mat_nuoc_bay.z)+' m)',s:'Thật',c:'Nội bộ',on:false,l:raster(function(g,done){g.addLayer(imgOv(flightWaterOv(),1,'gMid'));done();}),t:'<b>Mặt nước lúc bay</b> '+chip('Thật')+' '+esc(DEM.mat_nuoc_bay.ghi)},
   {n:'Chênh cao 2026 − 2023 (thân đập)',s:'Thật',c:'Nội bộ',on:false,l:raster(function(g,done){g.addLayer(imgOv(diffOv(),.85,'gMid'));done();}),t:'<b>Chênh cao 2026 − 2023</b> '+chip('Thật')+' Bề mặt UAV 2026 trừ đám mây điểm bóc địa hình 2023 (lưới 2 m, cả hai +0,7 m). Đỏ: 2026 cao hơn (thường là cây, công trình mới); xanh: 2026 thấp hơn; xám: trong ±0,15 m. Thang màu ±2 m.'},
   {h:'Mực nước và vùng ngập lòng hồ'},
   {n:'Vùng ngập theo mực nước đang chọn',s:'Mô phỏng',c:'Công khai',on:true,l:GS.fl,t:'<b>Vùng ngập lòng hồ</b> '+chip('Mô phỏng')+' Ô thấp hơn mực nước, nối liền với lòng hồ, chặn ở tim đập và ngưỡng tràn. Mặt đất lấy theo DEM 2023 (bóc địa hình, đã lọc cây) nơi có điểm, còn lại DEM 31/10; kéo thanh mực nước để vùng ngập lan theo. Dưới +'+m2(DEM.mat_nuoc_bay.z)+' m DEM không có đáy hồ nên vùng ngập chỉ là tối thiểu.'},
   {h:'Công trình đầu mối'},
   {n:'Mặt bằng công trình (từ mô hình 3D)',s:'Thật',c:'Nội bộ',on:true,l:raster(function(g,done){planOv(function(o){if(o)g.addLayer(imgOv(o,1,'gPlan'));done();});}),t:'<b>Mặt bằng công trình</b> '+chip('Thật')+' Mặt nhìn từ trên của mô hình tổng thể (đập đất tuyến thực, cống + tháp van, tràn, nhà quản lý), định vị theo tường chắn sóng trên DEM 50 m.'},
   {n:'Tim đập và cọc lý trình',s:'Thật',c:'Nội bộ',on:true,l:L.layerGroup([L.polyline(G.axis_dem,{color:'#b3261e',weight:3}),coc]),t:'<b>Tim đập</b> '+chip('Thật')+' '+esc(V.align.ghi)+' Chiều dài 896,64 m.'},
   {n:'Tim tràn và trục cống',s:'Thật',c:'Nội bộ',on:true,l:L.layerGroup([L.polyline(G.tran_dem,{color:'#6a1b9a',weight:3}),cong]),t:'<b>Tim tràn, trục cống</b> '+chip('Thật')+' Tràn đỉnh rộng B = 40 m, ngưỡng +41,10. Trục cống lấy theo mô hình 3D (ống thép D1,0).'},
   {n:'Mặt cắt ngang đang chọn (màn 3D)',s:'Thật',c:'Nội bộ',on:true,l:GS.secG,t:'<b>Mặt cắt ngang</b> Vị trí mặt cắt đang xem ở màn An toàn đập 3D. Bấm bản đồ rồi chọn "Mở mặt cắt" để đổi.'},
   {n:'Thiết bị quan trắc (thiết kế 2026)',s:'Thật',c:'Nội bộ',on:false,l:qtl,t:'<b>Thiết bị quan trắc</b> '+chip('Thật')+' 10 giếng thấm (QT01 tại d7, QT02 tại d17, QT03 đập phụ), trạm mực nước + mưa, trạm cống, 3 camera. Bản vẽ 2.1 (2026). Chưa có số đọc.'},
   {n:'Nhãn công trình (bản vẽ)',s:'Thật',c:'Nội bộ',on:true,l:nh,t:'<b>Nhãn</b> Chữ trên bản vẽ mặt bằng, đã căn theo DEM 50 m.'},
   {h:'Tham khảo'},
   {n:'Điểm lấy dự báo mưa',s:'Thật',c:'Công khai',on:false,l:L.circleMarker(FC.pt,{radius:6,color:'#0f6e74',weight:2,fillColor:'#fff',fillOpacity:1}),t:'<b>Điểm dự báo</b> '+chip('Thật')+' '+esc(FC.src)+'.'},
   {n:'Mặt nước hồ giải đoán ảnh vệ tinh (v0.1)',s:'Minh họa',c:'Công khai',on:false,l:L.geoJSON(C.lake,{style:{color:'#1f6f9f',weight:1,fillColor:'#3f8fbf',fillOpacity:.45}}),t:'<b>Mặt nước hồ v0.1</b> '+chip('Minh họa')+' '+esc(C.anh.nguon)},
   {n:'Vùng hạ du, bản đồ ngập',s:'Chưa có',c:'Công khai',l:null,t:'Báo cáo EPP có bảng diện tích ngập theo xã; chưa có bản đồ GIS và DEM hạ du.'}];
  var ensure=function(o){if(o.l&&o.l.build&&!o.l.built){o.l.built=1;$('mapinfo').textContent='Đang dựng lớp "'+o.n+'"…';setTimeout(function(){o.l.build(o.l,function(){$('mapinfo').innerHTML=o.t;});},20);}};
  $('lyrs').innerHTML=LY.map(function(o,i){if(o.h)return '<div class="lyh">'+esc(o.h)+'</div>';return '<div class="lyr"><input type="checkbox" data-i="'+i+'" '+(o.l?(o.on?'checked':''):'disabled')+' aria-label="'+esc(o.n)+'"><span>'+esc(o.n)+'<br>'+chip(o.s)+' <span class="chip">'+o.c+'</span></span><button class="i" data-i="'+i+'" title="Nguồn và độ tin cậy">(i)</button>'+(o.l?'<input type="range" min="0.1" max="1" step="0.1" value="1" data-o="'+i+'" aria-label="Độ mờ">':'')+'</div>';}).join('');
  var each=function(l,fn){l.eachLayer?l.eachLayer(function(x){each(x,fn);}):fn(l);};
  LY.forEach(function(o){if(o.l&&o.on){o.l.addTo(map);ensure(o);}});
  $('lyrs').addEventListener('change',function(e){var i=e.target.dataset.i;if(i!==undefined&&e.target.type==='checkbox'){var o=LY[i];if(e.target.checked){o.l.addTo(map);ensure(o);}else map.removeLayer(o.l);}});
  $('lyrs').addEventListener('input',function(e){var i=e.target.dataset.o;if(i===undefined)return;var v=+e.target.value;each(LY[i].l,function(x){if(x.setOpacity)x.setOpacity(v);else if(x.setStyle)x.setStyle({opacity:v,fillOpacity:v*.5});});});
  $('lyrs').addEventListener('click',function(e){if(e.target.classList.contains('i'))MI().innerHTML=LY[e.target.dataset.i].t;});
  /* thanh mực nước */
  $('gwz').value=S.wz||LV.MNDBT;gFlood(S.wz||LV.MNDBT);gSec();
  /* đọc tọa độ khi rê chuột */
  map.on('mousemove',function(e){var p=g2l(e.latlng.lat,e.latlng.lng),q=gZ(p[0],p[1]),z3=z23(p[0],p[1]);$('gread').innerHTML='X '+gxy(p[0]+V.O[0])+' · Y '+gxy(p[1]+V.O[1])+' · '+zTxt(p[0],p[1],q,z3,' · ',false);});
  map.on('click',gClick);map.on('dblclick',function(e){if(GS.tool){L.DomEvent.stop(e);gFinish();}});
  document.querySelectorAll('#gtools button[data-t]').forEach(function(b){b.onclick=function(){gTool(b.dataset.t);};});$('gexp').onclick=gExport;
  load23w(function(){if(!ZG){buildZG();gFlood(S.wz||LV.MNDBT);}});map.fitBounds(L.latLngBounds(G.axis_dem).extend(G.tran_dem[0]).extend(l2g(-700,300)).pad(0.15));}
function gFlood(z){if(!GS.fl)return;cancelAnimationFrame(GS.fr);GS.fr=requestAnimationFrame(function(){$('gwzv').textContent=sgn(z);
  GS.fl.clearLayers();var o=floodOv(z);GS.fl.addLayer(imgOv(o,.8,'gFlood'));var p=S.p,F=HTSIM.area(z,p)/1e6,Vv=HTSIM.vol(z,p)/1e6,Q=HTSIM.qTran(z,p);
  $('gwst').innerHTML='<div><span class="note">Diện tích (bảng Z–F–V 2023)</span><b class="num">'+vn((F*100).toFixed(1))+' ha</b></div><div><span class="note">Dung tích</span><b class="num">'+vn(Vv.toFixed(2))+' tr.m³</b></div><div><span class="note">Vùng ngập trên DEM</span><b class="num">'+vn((GS.fA*100).toFixed(1))+' ha</b></div><div><span class="note">Q tràn</span><b class="num">'+vn(Q.toFixed(1))+' m³/s</b></div>';});}
function gSec(){if(!GS.secG)return;GS.secG.clearLayers();var a=axisAt(T3.secK),p1=l2g(a.x-a.nx*110,a.y-a.ny*110),p2=l2g(a.x+a.nx*110,a.y+a.ny*110);GS.secG.addLayer(L.polyline([p1,p2],{color:'#e53935',weight:2.5,dashArray:'8 5'}).bindTooltip('Mặt cắt K0+'+vn(f1(T3.secK))));}
/* lớp địa hình đang bật: '23' chỉ 2023, '26' chỉ UAV 2026, '' cả hai hoặc không lớp nào */
function zMode(){if(!map||!LY)return '';var on=function(re){return LY.some(function(it){return it.n&&re.test(it.n)&&it.l&&map.hasLayer(it.l);});},a=on(/^(Ảnh trực giao UAV|Địa hình: bóng|Đường đồng mức 1 m)/),b=on(/2023/);return b&&!a?'23':a&&!b?'26':'';}
function zTxt(x,y,q,z3,sep,bold){var m=zMode(),o=[],B=function(s){return bold?'<b>'+s+'</b>':s;};
  if(m!=='23')o.push('Z UAV 2026'+(q.wet?' (mặt nước lúc bay)':'')+': '+B(isNaN(q.z)?'–':sgn(q.z)+' m'));
  if(m!=='26')o.push('Z PortCoast đo 2023'+(!isNaN(z3)&&z23fi(x,y)?' (nội suy dưới tán rừng)':'')+': '+B(isNaN(z3)?'–':sgn(z3)+' m'));return o.join(sep);}
/* bấm bản đồ: thông tin điểm */
function gClick(e){if(GS.tool){gAdd(e.latlng);return;}var p=g2l(e.latlng.lat,e.latlng.lng),q=gZ(p[0],p[1]),z3=z23(p[0],p[1]),pr=projAxis(p[0],p[1]),onDam=Math.abs(pr.o)<160&&pr.k>=0&&pr.k<=V.axis[V.axis.length-1][2];
  var h='<b>Điểm chọn</b><br>VN-2000: X '+gxy(p[0]+V.O[0])+' · Y '+gxy(p[1]+V.O[1])+'<br>WGS84: '+e.latlng.lat.toFixed(6)+', '+e.latlng.lng.toFixed(6)+'<br>'+zTxt(p[0],p[1],q,z3,'<br>',true)+
    (onDam?'<br>Lý trình K0+'+vn(f1(pr.k))+', cách tim '+vn(f1(Math.abs(pr.o)))+' m về '+(pr.o<0?'thượng lưu':'hạ lưu')+'<br><a href="#" id="gopen">Mở mặt cắt ngang tại đây (màn 3D)</a>':'');
  L.popup().setLatLng(e.latlng).setContent(h).openOn(map);setTimeout(function(){var a=$('gopen');if(a)a.onclick=function(ev){ev.preventDefault();T3.secK=pr.k;try{$('secKr').value=pr.k;$('secKv').textContent='K0+'+vn(f1(pr.k));}catch(x){}gSec();show('antoan');setTimeout(function(){if(T3.r){secLine();secShow();drawSec();}},300);};},30);}
/* công cụ: đo khoảng cách, đo diện tích, trắc dọc địa hình */
function gTool(t){gClear();map.closePopup();GS.tool=GS.tool===t?null:t;document.querySelectorAll('#gtools button[data-t]').forEach(function(b){b.classList.toggle('on',b.dataset.t===GS.tool);});map.doubleClickZoom[GS.tool?'disable':'enable']();
  MI().textContent=GS.tool?{len:'Đo chiều dài: bấm các điểm, bấm đúp để kết thúc.',area:'Đo diện tích: bấm các đỉnh, bấm đúp để khép vùng.',prof:'Trắc dọc địa hình: bấm các điểm của tuyến, bấm đúp để vẽ trắc dọc.'}[GS.tool]:'Đã tắt công cụ.';}
function gClear(){if(GS.dl)map.removeLayer(GS.dl);GS.dl=null;GS.pts=[];}
function gAdd(ll){GS.pts.push(ll);if(GS.dl)map.removeLayer(GS.dl);GS.dl=(GS.tool==='area'?L.polygon(GS.pts,{color:'#ff6f00',weight:2,fillOpacity:.15}):L.polyline(GS.pts,{color:GS.tool==='prof'?'#e53935':'#ff6f00',weight:2.5,dashArray:'6 4'})).addTo(map);
  var L2=GS.pts.map(function(q){return g2l(q.lat,q.lng);}),d=0;for(var i=1;i<L2.length;i++)d+=Math.hypot(L2[i][0]-L2[i-1][0],L2[i][1]-L2[i-1][1]);
  if(GS.tool==='len'||GS.tool==='prof')MI().innerHTML='Chiều dài: <b>'+vn(d.toFixed(2))+' m</b> ('+GS.pts.length+' điểm)';
  else{var A=0;for(var j=0;j<L2.length;j++){var k=(j+1)%L2.length;A+=L2[j][0]*L2[k][1]-L2[k][0]*L2[j][1];}MI().innerHTML='Diện tích: <b>'+vn((Math.abs(A)/2).toFixed(1))+' m²</b> = '+vn((Math.abs(A)/2e4).toFixed(3))+' ha · chu vi '+vn((d+(L2.length>2?Math.hypot(L2[0][0]-L2[L2.length-1][0],L2[0][1]-L2[L2.length-1][1]):0)).toFixed(1))+' m';}}
function gFinish(){if(GS.tool==='prof'&&GS.pts.length>1)gProfile(GS.pts.map(function(q){return g2l(q.lat,q.lng);}));GS.done=(GS.done||[]).concat(GS.dl?[{t:GS.tool,ll:GS.pts.map(function(q){return [q.lng,q.lat];})}]:[]);GS.tool=null;GS.dl=null;GS.pts=[];
  document.querySelectorAll('#gtools button[data-t]').forEach(function(b){b.classList.remove('on');});map.doubleClickZoom.enable();}
function gProfile(P){var pts=[],l3=[],s0=0;for(var i=1;i<P.length;i++){var L=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);for(var s=0;s<=L;s+=1){var x=P[i-1][0]+(P[i][0]-P[i-1][0])*s/L,y=P[i-1][1]+(P[i][1]-P[i-1][1])*s/L,q=gZ(x,y);pts.push([s0+s,q.wet?NaN:q.z]);l3.push([s0+s,z23(x,y)]);}s0+=L;}
  $('gprofc').hidden=false;var cv=$('gprof'),o=setup(cv),x=o.x,W=o.w,H=o.h;x.clearRect(0,0,W,H);var all=pts.concat(l3).filter(function(p){return isFinite(p[1]);});if(!all.length)return;
  var z0=Math.floor(Math.min.apply(null,all.map(function(p){return p[1];}))-1),z1=Math.ceil(Math.max.apply(null,all.map(function(p){return p[1];}))+1),Lm=40,R=10,T=10,B=20,X=function(v){return Lm+v/s0*(W-Lm-R);},Z=function(v){return H-B-(v-z0)/(z1-z0)*(H-T-B);};
  x.font='10px system-ui';for(var z=Math.ceil(z0/5)*5;z<=z1;z+=5){x.strokeStyle=css('--line');x.beginPath();x.moveTo(Lm,Z(z));x.lineTo(W-R,Z(z));x.stroke();x.fillStyle=css('--mute');x.fillText(z,6,Z(z)+3);}
  var st=s0>600?100:s0>200?50:20;for(var s2=0;s2<=s0;s2+=st){x.fillStyle=css('--mute');x.fillText(s2,X(s2)-6,H-5);}
  var wz=S.wz||LV.MNDBT;x.strokeStyle=css('--acc');x.setLineDash([4,3]);x.beginPath();x.moveTo(Lm,Z(wz));x.lineTo(W-R,Z(wz));x.stroke();x.setLineDash([]);x.fillStyle=css('--acc');x.fillText('MN '+sgn(wz),Lm+4,Z(wz)-3);
  var ln=function(A,c,w,d){x.strokeStyle=c;x.lineWidth=w;x.setLineDash(d||[]);x.beginPath();var pen=false;A.forEach(function(p){if(!isFinite(p[1])){pen=false;return;}pen?x.lineTo(X(p[0]),Z(p[1])):x.moveTo(X(p[0]),Z(p[1]));pen=true;});x.stroke();x.setLineDash([]);};
  ln(pts,'#8d6e63',1.8);ln(l3,'#1565c0',1.3,[5,3]);$('gproft').innerHTML='Trắc dọc dài '+vn(s0.toFixed(1))+' m · <b style="color:#8d6e63">━</b> UAV 2026 (DEM 50 m / 31/10) <b style="color:#1565c0">╍</b> bóc địa hình 2023 · chỗ mặt nước lúc bay để trống (không có đáy).';}
/* xuất GeoJSON (WGS84) các lớp vector */
function gExport(){var G=V.gis,F=[],ft=function(g,p){F.push({type:'Feature',geometry:g,properties:p});},sw=function(a){return [a[1],a[0]];};
  ft({type:'LineString',coordinates:G.axis_dem.map(sw)},{lop:'Tim đập',nguon:'bản vẽ căn theo DEM 50 m'});G.coc_dem.forEach(function(c){ft({type:'Point',coordinates:[c[3],c[2]]},{lop:'Cọc tim tuyến',ten:c[0],ly_trinh_m:c[1]});});
  ft({type:'LineString',coordinates:G.tran_dem.map(sw)},{lop:'Tim tràn'});var ca=V.revit.cong_ax;ft({type:'LineString',coordinates:[sw(l2g(ca[0][0],ca[0][1])),sw(l2g(ca[1][0],ca[1][1]))]},{lop:'Trục cống'});
  G.qt_dem.forEach(function(q){ft({type:'Point',coordinates:[q[3],q[2]]},{lop:'Thiết bị quan trắc',ma:q[0],loai:q[1]});});
  (GS.done||[]).forEach(function(d){ft(d.t==='area'?{type:'Polygon',coordinates:[d.ll.concat([d.ll[0]])]}:{type:'LineString',coordinates:d.ll},{lop:{len:'Đường đo',area:'Vùng đo',prof:'Tuyến trắc dọc'}[d.t]});});
  var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({type:'FeatureCollection',name:'HoaTrung_WebGIS',features:F})],{type:'application/geo+json'}));a.download='HoaTrung_WebGIS.geojson';document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},500);}

/* từ mặt cắt ở Công trình 3D sang WebGIS đúng vị trí */
function goMapSection(){show('webgis');setTimeout(function(){if(!map)return;gSec();var t=(T3.mode==='bim'&&typeof BM==='object')?BM.tab:'ngang',P;
  if(t==='tran')P=V.gis.tran_dem;else if(t==='cong'){var c=V.revit.cong_ax;P=[l2g(c[0][0],c[0][1]),l2g(c[1][0],c[1][1])];}else if(t==='doc'||t==='tong')P=V.gis.axis_dem;
  else{var a=axisAt(T3.secK);P=[l2g(a.x-a.nx*110,a.y-a.ny*110),l2g(a.x+a.nx*110,a.y+a.ny*110)];}map.fitBounds(L.latLngBounds(P).pad(0.35),{maxZoom:19});},350);}
$('secMap').onclick=goMapSection;

/* ---------- An toàn đập 3D ---------- */
var T3={mode:'dia',ex:2,secK:659.8};
var DEM=V.dem,NX=DEM.nx,NY=DEM.ny,DX=DEM.dx,Ze=null,Wf=null,BAR=null,MASK=null;
function hypC(z){var s=[[36,[118,170,92]],[42,[150,192,96]],[50,[212,214,118]],[60,[226,186,104]],[75,[196,138,82]],[95,[150,104,78]],[118,[240,238,234]]];if(!(z>s[0][0]))return s[0][1];for(var i=1;i<s.length;i++)if(z<=s[i][0]){var t=(z-s[i-1][0])/(s[i][0]-s[i-1][0]),A=s[i-1][1],B=s[i][1];return [A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,A[2]+(B[2]-A[2])*t];}return s[s.length-1][1];}
function bathyCol(z){var t=Math.max(0,Math.min(1,(z-22)/(DEM.flight_wl-22))),A=[8,30,72],B=[96,150,186];return [A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,A[2]+(B[2]-A[2])*t];}
function decodeDEM(){
  var u=new Uint16Array(b64d(DEM.b64).buffer);Ze=new Float32Array(NX*NY);Wf=new Uint8Array(NX*NY);
  var bu=V.bathy?new Uint16Array(b64d(V.bathy.b64).buffer):null;
  for(var i=0;i<u.length;i++){var v=u[i];if(v===0)Ze[i]=NaN;else if(v===1){Ze[i]=bu&&bu[i]?(bu[i]-2)/50+10:DEM.flight_wl;Wf[i]=1;}else Ze[i]=(v-2)/50+10;}
  BAR=new Uint8Array(NX*NY);MASK=new Uint8Array(NX*NY);
  var mark=function(x,y){var c=Math.round((x-DEM.x0)/DX),r=Math.round((DEM.y0-y)/DX);for(var a=-1;a<=1;a++)for(var b=-1;b<=1;b++){var rr=r+a,cc=c+b;if(rr>=0&&rr<NY&&cc>=0&&cc<NX)BAR[rr*NX+cc]=1;}};
  var seg=function(p,q){var n=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/(DX/2));for(var k=0;k<=n;k++)mark(p[0]+(q[0]-p[0])*k/n,p[1]+(q[1]-p[1])*k/n);};
  for(var k=1;k<V.axis.length;k++)seg(V.axis[k-1],V.axis[k]);
  var tr=V.tran,dx=tr.p1[0]-tr.p0[0],dy=tr.p1[1]-tr.p0[1],Lt=Math.hypot(dx,dy),ux=dx/Lt,uy=dy/Lt,s=tr.K0+24,c={x:tr.p0[0]+ux*s,y:tr.p0[1]+uy*s};
  seg([c.x-uy*-45,c.y+ux*-45],[c.x-uy*45,c.y+ux*45]);T3.sill=[c.x,c.y];}
var P5=V.dem50,ZP=null;
function decodeP5(){var u=new Uint16Array(b64d(P5.b64).buffer);ZP=new Float32Array(P5.nx*P5.ny);for(var i=0;i<u.length;i++)ZP[i]=u[i]===0?NaN:(u[i]-2)/50+10;}
function p5Z(x,y){var c=(x-P5.x0)/P5.dx,r=(P5.y0-y)/P5.dx,c0=Math.floor(c),r0=Math.floor(r);if(c0<0||r0<0||c0>=P5.nx-1||r0>=P5.ny-1)return NaN;
  var a=c-c0,b=r-r0,i=r0*P5.nx+c0;return ZP[i]*(1-a)*(1-b)+ZP[i+1]*a*(1-b)+ZP[i+P5.nx]*(1-a)*b+ZP[i+P5.nx+1]*a*b;}
var L23=V.las23,Z23=null;
function decodeL23(){var u=new Uint16Array(b64d(L23.b64).buffer);Z23=new Float32Array(L23.nx*L23.ny);for(var i=0;i<u.length;i++)Z23[i]=u[i]===0?NaN:(u[i]-2)/50+10;}
function z23fi(x,y){var W=V.las23w,F=window.Z23F;if(!F)return false;var c=Math.round((x-W.x0)/W.dx),r=Math.round((W.y0-y)/W.dx);if(c<0||r<0||c>=W.nx||r>=W.ny)return false;var i=r*W.nx+c;return !!(F[i>>3]&(128>>(i&7)));}
function z23w(x,y){var W=V.las23w,Z=window.Z23W;if(!Z)return NaN;var c=(x-W.x0)/W.dx,r=(W.y0-y)/W.dx,c0=Math.floor(c),r0=Math.floor(r);if(c0<0||r0<0||c0>=W.nx-1||r0>=W.ny-1)return NaN;
  var a=c-c0,b=r-r0,i=r0*W.nx+c0,q=[Z[i],Z[i+1],Z[i+W.nx],Z[i+W.nx+1]],w=[(1-a)*(1-b),a*(1-b),(1-a)*b,a*b],s=0,sw=0;for(var k=0;k<4;k++)if(!isNaN(q[k])){s+=q[k]*w[k];sw+=w[k];}return sw>0.3?s/sw:NaN;}
function z23(x,y){if(!Z23)decodeL23();var c=(x-L23.x0)/L23.dx,r=(L23.y0-y)/L23.dx,c0=Math.floor(c),r0=Math.floor(r);if(c0<0||r0<0||c0>=L23.nx-1||r0>=L23.ny-1)return z23w(x,y);
  var a=c-c0,b=r-r0,i=r0*L23.nx+c0,q=[Z23[i],Z23[i+1],Z23[i+L23.nx],Z23[i+L23.nx+1]],w=[(1-a)*(1-b),a*(1-b),(1-a)*b,a*b],s=0,sw=0;for(var k=0;k<4;k++)if(!isNaN(q[k])){s+=q[k]*w[k];sw+=w[k];}return sw>0.3?s/sw:NaN;}
function p5keep(x,y){if(!T3.pkeep)return true;var c=Math.floor((x-P5.x0)/P5.dx),r=Math.floor((P5.y0-y)/P5.dx);return c>=0&&r>=0&&c<P5.nx-1&&r<P5.ny-1&&T3.pkeep[r*(P5.nx-1)+c]===1;}
function demZ(x,y){var zp=ZP&&(!T3.p5||T3.p5.visible)&&p5keep(x,y)?p5Z(x,y):NaN;if(!isNaN(zp))return zp;var c=(x-DEM.x0)/DX,r=(DEM.y0-y)/DX,c0=Math.floor(c),r0=Math.floor(r);if(c0<0||r0<0||c0>=NX-1||r0>=NY-1)return NaN;
  var a=c-c0,b=r-r0,i=r0*NX+c0,z00=Ze[i],z10=Ze[i+1],z01=Ze[i+NX],z11=Ze[i+NX+1];return z00*(1-a)*(1-b)+z10*a*(1-b)+z01*(1-a)*b+z11*a*b;}
/* mặt đất dùng cho vùng ngập: DEM 2023 (mặt đất, đã lọc cây) nơi có điểm, còn lại DEM 31/10 */
var ZG=null;function buildZG(){if(!Ze)decodeDEM();if(!window.Z23W)return;ZG=new Float32Array(NX*NY);for(var r=0;r<NY;r++)for(var c=0;c<NX;c++){var i=r*NX+c,z=Wf[i]?NaN:z23w(DEM.x0+c*DX,DEM.y0-r*DX);ZG[i]=isNaN(z)?Ze[i]:z;}}
/* mực nước bắt đầu ngập của từng ô (như Đạ Sị, lớp L): mực nước hồ thấp nhất để ô nối được vào lòng hồ.
   Tính một lần bằng "lấp đầy ưu tiên" từ vùng nước lúc bay (ngập từ MNC), chặn ở tim đập và ngưỡng tràn. */
var LVL=null,LVLg=null;
function buildLVL(){if(!Ze)decodeDEM();var N=NX*NY,EG=ZG||Ze,L=new Float32Array(N).fill(Infinity),hk=new Float32Array(4*N+8),hv=new Int32Array(4*N+8),n=0;
  var push=function(k,v){var i=n++;while(i>0){var p=(i-1)>>1;if(hk[p]<=k)break;hk[i]=hk[p];hv[i]=hv[p];i=p;}hk[i]=k;hv[i]=v;};
  var pop=function(){var v=hv[0],k=hk[--n],vv=hv[n],i=0;for(;;){var l=2*i+1;if(l>=n)break;var r=l+1,m=(r<n&&hk[r]<hk[l])?r:l;if(hk[m]>=k)break;hk[i]=hk[m];hv[i]=hv[m];i=m;}hk[i]=k;hv[i]=vv;return v;};
  if(V.bathy){var s0=-1;for(var i=0;i<N;i++)if(Wf[i]&&!BAR[i]&&(s0<0||Ze[i]<Ze[s0]))s0=i;if(s0>=0){L[s0]=Ze[s0];push(Ze[s0],s0);}}else for(var i=0;i<N;i++)if(Wf[i]&&!BAR[i]){L[i]=LV.MNC;push(LV.MNC,i);}
  if(!n){var c=Math.round((-300-DEM.x0)/DX),r=Math.round((DEM.y0-60)/DX),s=r*NX+c;L[s]=EG[s];push(EG[s],s);}
  var done=new Uint8Array(N);
  while(n){var j=pop();if(done[j])continue;done[j]=1;var r2=(j/NX)|0,c2=j-r2*NX,lj=L[j];
    var nb=[c2>0?j-1:-1,c2<NX-1?j+1:-1,r2>0?j-NX:-1,r2<NY-1?j+NX:-1];
    for(var k=0;k<4;k++){var q=nb[k];if(q<0||BAR[q]||done[q])continue;var z=Wf[q]&&!V.bathy?LV.MNC:EG[q];if(!(z===z))continue;var v=Math.max(lj,z);if(v<L[q]){L[q]=v;push(v,q);}}}
  LVL=L;LVLg=new Float32Array(N);for(var i=0;i<N;i++){var g=Ze[i],h=ZG?ZG[i]:NaN;if(!(g===g)||(h===h&&h<g))g=h;LVLg[i]=g===g?g:-1e3;}}
function waterMask(Z){if(!LVL||(ZG&&LVL.zg!==ZG)){buildLVL();LVL.zg=ZG;}var n=0;for(var i=0;i<NX*NY;i++){var w=LVL[i]<=Z?1:0;MASK[i]=w;n+=w;}return n;}
/* mặt nước dùng chung lưới với địa hình: đỉnh ngập ở mực nước, đỉnh khô hạ 0,5 m dưới mặt đất → mép nước chạy theo sườn đồi */
function waterGeo(THREE){var N=NX*NY,p=new Float32Array(N*3),nr=new Float32Array(N*3);for(var r=0;r<NY;r++)for(var c=0;c<NX;c++){var i=r*NX+c;p[i*3]=DEM.x0+c*DX;p[i*3+1]=DEM.y0-r*DX;p[i*3+2]=LV.MNDBT;nr[i*3+2]=1;}
  var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(nr,3));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(N*3).fill(0.5),3));g.setIndex(new THREE.BufferAttribute(new Uint32Array((NX-1)*(NY-1)*6),1));g.setDrawRange(0,0);return g;}
function waterUpd(Z){var g=T3.wplane.geometry,p=g.attributes.position.array,ix=g.index.array,m=0,F=0,Vs=0;
  var cl=g.attributes.color.array;
  for(var i=0;i<NX*NY;i++){var w=MASK[i],gz=LVLg[i];p[i*3+2]=w?Z:Math.min(Z,gz)-0.5;var dd=Z-gz,t=Math.max(0,Math.min(1,Math.sqrt(Math.max(0,dd)/16)));cl[i*3]=(120-112*t)/255;cl[i*3+1]=(180-142*t)/255;cl[i*3+2]=(205-125*t)/255;if(w){F++;var dz=Wf[i]&&!V.bathy?Z-DEM.flight_wl:Z-gz;if(dz>0)Vs+=dz;}}
  g.attributes.color.needsUpdate=true;
  for(var r=0;r<NY-1;r++)for(var c=0;c<NX-1;c++){var a=r*NX+c,b=a+1,d=a+NX,e=d+1;if(MASK[a]||MASK[b]||MASK[d]||MASK[e]){ix[m++]=a;ix[m++]=d;ix[m++]=b;ix[m++]=b;ix[m++]=d;ix[m++]=e;}}
  g.setDrawRange(0,m);g.index.needsUpdate=true;g.attributes.position.needsUpdate=true;g.computeBoundingSphere();T3.wF=F*DX*DX/1e6;T3.wV=Vs*DX*DX/1e6;}
function render(){if(!T3.r||!$('v-antoan').classList.contains('on')||(typeof CG==='object'&&CG.on))return;T3.r.render(T3.sc,T3.cam);placeLabels();}
function placeLabels(){if(!T3.lb)return;var W=T3.r.domElement.clientWidth,H=T3.r.domElement.clientHeight,v=new window.THREE.Vector3(),show=T3.mode==='dia'&&$('lbtog').checked;
  T3.lb.forEach(function(o){if(!show||(o.qt&&!$('qttog').checked)){o.el.style.display='none';return;}v.set(o.p[0],o.p[1],o.z*T3.ex).project(T3.cam);
    if(v.z>1||v.x<-1.1||v.x>1.1||v.y<-1.1||v.y>1.1){o.el.style.display='none';return;}o.el.style.display='';o.el.style.transform='translate(-50%,-100%) translate('+((v.x+1)/2*W)+'px,'+((1-v.y)/2*H)+'px)';});}
function ramp(z){var s=[[20,[86,110,98]],[30,[120,140,96]],[38,[150,160,104]],[45,[176,168,120]],[60,[160,138,100]],[90,[132,116,96]],[130,[214,206,196]]],i=0;if(!(z>=20))return [86,110,98];
  while(i<s.length-2&&z>s[i+1][0])i++;var a=s[i],b=s[i+1],t=Math.min(1,Math.max(0,(z-a[0])/(b[0]-a[0])));return [a[1][0]+(b[1][0]-a[1][0])*t,a[1][1]+(b[1][1]-a[1][1])*t,a[1][2]+(b[1][2]-a[1][2])*t];}
function uvOf(pos,o){var n=pos.length/3,uv=new Float32Array(n*2),W=o.w*o.dx,H=o.h*o.dx;for(var i=0;i<n;i++){uv[i*2]=(pos[i*3]-o.x0)/W;uv[i*2+1]=1-(o.y0-pos[i*3+1])/H;}return uv;}
/* ảnh trực giao 31/10: ô ảnh trắng (ngoài vùng bay) giữ màu theo cao độ */
function loadOrtho(THREE){var n=0;[T3.terr,T3.p5].forEach(function(m){var o=m.userData.o,img=new Image();img.onload=function(){
    var t=new THREE.Texture(img);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(8,T3.r.capabilities.getMaxAnisotropy());t.needsUpdate=true;
    var cw=Math.min(o.w,1100),ch=Math.round(o.h*cw/o.w),cv=document.createElement('canvas');cv.width=cw;cv.height=ch;var x=cv.getContext('2d');x.drawImage(img,0,0,cw,ch);var d=x.getImageData(0,0,cw,ch).data;
    var p=m.geometry.attributes.position.array,uv=m.geometry.attributes.uv.array,hy=m.userData.hyp,ph=new Float32Array(hy.length);
    for(var i=0;i<p.length/3;i++){var c=Math.floor(uv[i*2]*cw),r=Math.floor((1-uv[i*2+1])*ch),cov=false;if(c>=0&&r>=0&&c<cw&&r<ch){var k=(r*cw+c)*4;cov=!(d[k]>247&&d[k+1]>247&&d[k+2]>247);}
      if(cov){ph[i*3]=ph[i*3+1]=ph[i*3+2]=1;}else{ph[i*3]=hy[i*3];ph[i*3+1]=hy[i*3+1];ph[i*3+2]=hy[i*3+2];}}
    m.userData.ph=ph;m.userData.tex=t;if(++n===2){setTex();rvOrtho();}};img.src='data:image/jpeg;base64,'+o.b64;});}
/* nền trời: dải màu từ xanh nhạt (đỉnh) tới trắng xám (chân trời) */
function skyTex(THREE,st){st=st||['#8fb5d9','#cddff0','#eef2f4'];var c=document.createElement('canvas');c.width=4;c.height=256;var x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,st[0]);g.addColorStop(0.55,st[1]);g.addColorStop(1,st[2]);x.fillStyle=g;x.fillRect(0,0,4,256);var t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
/* phủ màu thực tế từ ảnh trực giao UAV lên các mặt hướng lên của mô hình Revit (đập, tràn, cống) */
var ORT={mix:0.9,mats:[]};
function rvOrtho(){var THREE=window.THREE;if(!THREE||!T3.rv||!T3.rv.children.length||!T3.p5||!T3.p5.userData.tex||!T3.terr.userData.tex||ORT.done)return;ORT.done=1;
  var O50=V.ortho50,O=V.ortho,cache={};
  var inO=function(bb,o){return bb[0]>=o.x0&&bb[2]<=o.x0+o.w*o.dx&&bb[3]<=o.y0&&bb[1]>=o.y0-o.h*o.dx;};
  var mk=function(src,o,tex){var k=src.uuid+'|'+tex.uuid;if(cache[k])return cache[k];var m=src.clone();if(src.clippingPlanes)m.clippingPlanes=src.clippingPlanes;m.map=tex;m.userData.ort=1;
    m.onBeforeCompile=function(s){s.uniforms.uOrt={value:ORT.mix};m.userData.sh=s;
      s.vertexShader='varying float vNz;varying vec3 vWq;\n'+s.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n vNz=normalize((modelMatrix*vec4(objectNormal,0.)).xyz).z; vWq=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader='uniform float uOrt;varying float vNz;varying vec3 vWq;\nfloat hO(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\n'+s.fragmentShader.replace('#include <map_fragment>','#ifdef USE_MAP\n vec4 tx=texture2D(map,vMapUv);float nod=step(0.965,min(tx.r,min(tx.g,tx.b)));\n float w=uOrt*smoothstep(0.4,0.8,abs(vNz))*(1.-nod)*(1.-smoothstep(0.015,0.07,tx.b-tx.r));\n float lu=dot(tx.rgb,vec3(.299,.587,.114));vec3 tc=clamp(mix(vec3(lu),tx.rgb,1.15)*1.03,0.,1.);tc*=0.93+0.14*hO(floor(vWq.xy*3.));\n diffuseColor.rgb=mix(diffuseColor.rgb,tc,w);\n#endif');};
    m.customProgramCacheKey=function(){return 'ort';};ORT.mats.push(m);cache[k]=m;return m;};
  /* bê tông: mạch ngừng mỗi 10 m theo phương ngang + vệt ố dọc trên mặt đứng, tính theo tọa độ thực */
  var nmC='';var mkC=function(src){var k='C'+src.uuid;if(cache[k])return cache[k];var m=src.clone();if(src.clippingPlanes)m.clippingPlanes=src.clippingPlanes;if(/BTCT|BT M|BT tu/.test(nmC)&&!/son/i.test(nmC))m.color.setRGB(0.79,0.76,0.69);
    m.onBeforeCompile=function(s){s.vertexShader='varying vec3 vWp;varying float vNz;\n'+s.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n vNz=normalize((modelMatrix*vec4(objectNormal,0.)).xyz).z; vWp=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader='varying vec3 vWp;varying float vNz;\nfloat hC(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat nC(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hC(i),hC(i+vec2(1,0)),f.x),mix(hC(i+vec2(0,1)),hC(i+1.),f.x),f.y);}\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n float vt=1.-abs(vNz);vec2 q=vec2(vWp.x+vWp.y,vWp.z);\n float st=nC(vec2(q.x*0.9,q.y*0.12))*vt;\n vec2 g=abs(fract(vWp.xy/10.)-0.5);\n float ln=step(0.492,max(g.x,g.y));\n float sp=nC(vWp.xy*0.35)*0.5+nC(vWp.xy*1.7)*0.5;\n float stn=smoothstep(0.62,0.85,nC(vWp.xy*0.12+3.1))*0.18;\n diffuseColor.rgb*=(0.9+0.14*sp)*(1.-0.16*st)*(1.-0.11*ln)*(1.-stn*0.7);');};
    m.customProgramCacheKey=function(){return 'conc';};cache[k]=m;return m;};
  var EX=/Kinh|Glass|Thep ong|Cát lọc|Dăm sỏi|Tang loc|Dat dap|BT lot/;
  [T3.rv,T3.rvb].forEach(function(G){G.children.forEach(function(me){var m=me.userData.rv;if(!m||m.g==='nql'||m.t>0)return;if(G===T3.rvb&&m.g==='dap')return;if(m.g!=='dap'||EX.test(m.m)){if(/BT|Da xay/.test(m.m)){nmC=m.m;me.material=mkC(me.material);}return;}
    var p=me.geometry.attributes.position.array,bb=[1e9,1e9,-1e9,-1e9];for(var j=0;j<p.length;j+=3){if(p[j]<bb[0])bb[0]=p[j];if(p[j+1]<bb[1])bb[1]=p[j+1];if(p[j]>bb[2])bb[2]=p[j];if(p[j+1]>bb[3])bb[3]=p[j+1];}
    var use50=inO(bb,O50),o=use50?O50:O,tex=use50?T3.p5.userData.tex:T3.terr.userData.tex;
    if(!me.geometry.userData.uvo||me.geometry.userData.uvo!==o){me.geometry.setAttribute('uv',new THREE.BufferAttribute(uvOf(p,o),2));me.geometry.userData.uvo=o;}
    me.material=mk(me.material,o,tex);});});
  render();}
function setOrt(v){ORT.mix=v;ORT.mats.forEach(function(m){if(m.userData.sh)m.userData.sh.uniforms.uOrt.value=v;});render();}
function rvSurf(){if(!T3.rv)return;var on=$('rvsurf').checked;T3.rv.children.forEach(function(me){var m=me.userData.rv;if(m&&m.g==='dap'&&/Cỏ|Đá|Dat dap|Tam BTCT|Tang loc|Cát|Dăm/.test(m.m))me.visible=on;});}
function setTex(){var on=$('phtog').checked;rvSurf();[T3.terr,T3.p5].forEach(function(m){var u=m.userData;if(!u.ph)return;m.material.map=on?u.tex:null;m.material.needsUpdate=true;
  m.geometry.setAttribute('color',new window.THREE.BufferAttribute(on?u.ph:u.hyp,3));});
  if(T3.wfl&&!V.bathy){T3.wfl.geometry.setAttribute('color',T3.terr.geometry.attributes.color);T3.wfl.material.map=T3.terr.material.map;T3.wfl.material.needsUpdate=true;}render();}
function init3D(){load23w(function(){if(!ZG){buildZG();if(T3.r&&typeof setWZ==='function')setWZ(S.wz||LV.MNDBT);}});
  if(T3.r)return;var THREE=window.THREE,box=$('three'),W=box.clientWidth,H=box.clientHeight;decodeDEM();decodeP5();
  var sc=new THREE.Scene();sc.background=skyTex(THREE);sc.fog=new THREE.Fog(0xe8eef2,2500,9000);var cam=new THREE.PerspectiveCamera(45,W/H,1,20000);cam.up.set(0,0,1);
  var rd=new THREE.WebGLRenderer({antialias:true});rd.localClippingEnabled=true;T3.clipP=new THREE.Plane(new THREE.Vector3(0,0,1),1e6);rd.setPixelRatio(window.devicePixelRatio||1);rd.setSize(W,H);box.insertBefore(rd.domElement,box.firstChild);
  var ct=new window.OrbitControls(cam,rd.domElement);ct.addEventListener('change',render);T3.ct=ct;
  T3.hl=new THREE.HemisphereLight(0xe6f0fa,0x6b5f4c,1.05);sc.add(T3.hl);var dl=new THREE.DirectionalLight(0xfff4e2,1.45);dl.position.set(-450,-650,520);sc.add(dl);T3.dl=dl;
  /* --- địa hình UAV --- */
  var dia=new THREE.Group(),pos=new Float32Array(NX*NY*3),col=new Float32Array(NX*NY*3),idx=[],i,r,c;
  for(r=0;r<NY;r++)for(c=0;c<NX;c++){i=r*NX+c;var z=Ze[i];pos[i*3]=DEM.x0+c*DX;pos[i*3+1]=DEM.y0-r*DX;pos[i*3+2]=isNaN(z)?20:z;
    var k=Wf[i]?(V.bathy?bathyCol(z):[74,124,170]):hypC(z);col[i*3]=k[0]/255;col[i*3+1]=k[1]/255;col[i*3+2]=k[2]/255;}
  /* cắt ghép: ô DEM 31/10 nào nằm trọn trong vùng DEM 50 m có số liệu thì bỏ; DEM 50 m chỉ vẽ trong đúng các ô đã bỏ đó → không chồng lớp */
  /* DEM 50 m chỉ giữ thân đập: bỏ ô trống và ô mặt nước thượng lưu lúc bay 50 m (phẳng ≈ wl50) → lòng hồ lấy DEM 31/10 */
  /* phía thượng lưu, DEM 50 m dưới mép nước lúc bay là mặt nội suy (không phải đáy hồ): chỉ giữ nơi DEM 31/10 là đất và hai DEM chênh < 1 m */
  var pn=P5.nx-1,pm=P5.ny-1,pkeep=new Uint8Array(pn*pm),nUp=0;
  var z31=function(x,y){var cc=Math.round((x-DEM.x0)/DX),rr=Math.round((DEM.y0-y)/DX);if(cc<0||rr<0||cc>=NX||rr>=NY)return NaN;var j=rr*NX+cc;return Wf[j]?NaN:Ze[j];};
  for(r=0;r<pm;r++)for(c=0;c<pn;c++){i=r*P5.nx+c;var z4=[ZP[i],ZP[i+1],ZP[i+P5.nx],ZP[i+P5.nx+1]];if(z4.some(isNaN))continue;
    var xc=P5.x0+(c+.5)*P5.dx,yc=P5.y0-(r+.5)*P5.dx;if(projAxis(xc,yc).o<-4){var zb=z31(xc,yc),za=(z4[0]+z4[1]+z4[2]+z4[3])/4;if(isNaN(zb)||Math.abs(za-zb)>1){nUp++;continue;}}pkeep[r*pn+c]=1;}
  T3.nUp=nUp;
  var inK=function(x,y){var cc=Math.floor((x-P5.x0)/P5.dx),rr=Math.floor((P5.y0-y)/P5.dx);if(cc<0||rr<0||cc>=pn||rr>=pm)return false;return pkeep[rr*pn+cc]===1;};
  var cut=new Uint8Array(NX*NY),idxF=[],idxW=[],idxN=[],q,s;
  for(r=0;r<NY-1;r++)for(c=0;c<NX-1;c++){i=r*NX+c;var ok=true;for(q=0;q<=4&&ok;q++)for(s=0;s<=4&&ok;s++)if(!inK(DEM.x0+(c+q/4)*DX-(q===4?1e-6:0),DEM.y0-(r+s/4)*DX+(s===4?1e-6:0)))ok=false;cut[i]=ok?1:0;
    if(isNaN(Ze[i])||isNaN(Ze[i+1])||isNaN(Ze[i+NX])||isNaN(Ze[i+NX+1])){if(!ok)cut[i]=2;continue;}idxN.push(i,i+NX,i+1,i+1,i+NX,i+NX+1);
    if(Wf[i]&&Wf[i+1]&&Wf[i+NX]&&Wf[i+NX+1]){idxW.push(i,i+NX,i+1,i+1,i+NX,i+NX+1);continue;}idxF.push(i,i+NX,i+1,i+1,i+NX,i+NX+1);if(!ok)idx.push(i,i+NX,i+1,i+1,i+NX,i+NX+1);}
  T3.cut=cut;T3.pkeep=pkeep;
  var geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.setIndex(idxN);geo.computeVertexNormals();geo.setIndex(idx);
  geo.setAttribute('uv',new THREE.BufferAttribute(uvOf(pos,V.ortho),2));
  T3.terr=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true}));T3.terr.userData={hyp:col,ph:null,o:V.ortho,rawCut:idx,rawFull:idx.length?idxF:idxF,burn:null};T3.terr.userData.rawFull=idxF;setTerrIdx();dia.add(T3.terr);
  /* mặt nước lúc bay 31/10: lớp riêng, phẳng ở mực nước lúc bay (DEM trong vùng nước chỉ là mặt nội suy) */
  var gw=new THREE.BufferGeometry();gw.setAttribute('position',geo.attributes.position);gw.setAttribute('color',V.bathy?new THREE.BufferAttribute(col.slice(),3):geo.attributes.color);gw.setAttribute('normal',geo.attributes.normal);gw.setAttribute('uv',geo.attributes.uv);gw.setIndex(idxW);
  T3.wfl=new THREE.Mesh(gw,new THREE.MeshLambertMaterial({vertexColors:true}));dia.add(T3.wfl);var MB=DEM.mat_nuoc_bay;$('wflnote').textContent='(+'+m2(MB.z)+' m · '+vn(MB.km2.toFixed(3))+' km², tách theo ảnh; tắt để thấy chỗ DEM không có đáy)';
  (function(){var nx=P5.nx,ny=P5.ny,ps=new Float32Array(nx*ny*3),cl=new Float32Array(nx*ny*3),ix=[],r,c,i;
    for(r=0;r<ny;r++)for(c=0;c<nx;c++){i=r*nx+c;var z=ZP[i];ps[i*3]=P5.x0+c*P5.dx;ps[i*3+1]=P5.y0-r*P5.dx;ps[i*3+2]=isNaN(z)?20:z;var k=ramp(z);cl[i*3]=k[0]/255;cl[i*3+1]=k[1]/255;cl[i*3+2]=k[2]/255;}
    for(r=0;r<ny-1;r++)for(c=0;c<nx-1;c++){i=r*nx+c;if(!T3.pkeep[r*(nx-1)+c])continue;
      var mc=Math.floor((P5.x0+(c+.5)*P5.dx-DEM.x0)/DX),mr=Math.floor((DEM.y0-(P5.y0-(r+.5)*P5.dx))/DX);if(mc<0||mr<0||mc>=NX-1||mr>=NY-1||!T3.cut[mr*NX+mc])continue;ix.push(i,i+nx,i+1,i+1,i+nx,i+nx+1);}
    var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(ps,3));g.setAttribute('color',new THREE.BufferAttribute(cl,3));g.setIndex(ix);g.computeVertexNormals();
    g.setAttribute('uv',new THREE.BufferAttribute(uvOf(ps,V.ortho50),2));
    T3.p5=new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:2}));T3.p5.userData={hyp:cl,ph:null,o:V.ortho50};dia.add(T3.p5);})();
  loadOrtho(THREE);
  T3.rv=new THREE.Group();T3.rv.visible=$('rvtog').checked;dia.add(T3.rv);loadRevit(THREE);
  var wd=new Uint8Array(NX*NY*4);T3.wtex=new THREE.DataTexture(wd,NX,NY,THREE.RGBAFormat);T3.wtex.magFilter=THREE.LinearFilter;T3.wtex.needsUpdate=true;
  T3.wplane=new THREE.Mesh(waterGeo(THREE),new THREE.MeshPhongMaterial({color:0xffffff,vertexColors:true,specular:0x2a4050,transparent:true,opacity:.86,depthWrite:false,shininess:60,side:THREE.DoubleSide}));T3.wplane.renderOrder=2;T3.wplane.visible=$('wtog').checked;
  dia.add(T3.wplane);
  var line=function(pts,color,w){var g=new THREE.BufferGeometry().setFromPoints(pts.map(function(p){return new THREE.Vector3(p[0],p[1],p[2]);}));return new THREE.Line(g,new THREE.LineBasicMaterial({color:color}));};
  var dens=function(a,b,lift){var n=Math.max(2,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/3)),o=[];for(var k=0;k<=n;k++){var x=a[0]+(b[0]-a[0])*k/n,y=a[1]+(b[1]-a[1])*k/n,zz=demZ(x,y);o.push([x,y,(isNaN(zz)?LV.dinh:zz)+lift]);}return o;};
  var axp=[];for(i=1;i<V.axis.length;i++)axp=axp.concat(dens(V.axis[i-1],V.axis[i],0.6));dia.add(line(axp,0xb3261e));
  dia.add(line(dens(V.tran.p0,V.tran.p1,0.6),0x6a1b9a));
  T3.secLine=line([[0,0,0],[1,1,1]],0xff2d55);T3.secLine.visible=false;dia.add(T3.secLine);
  T3.qtg=new THREE.Group();V.qt.forEach(function(q){if(!/Giếng/.test(q.loai))return;var zz=demZ(q.p[0],q.p[1]);if(isNaN(zz))return;var m=new THREE.Mesh(new THREE.CylinderGeometry(1.6,1.6,8,10),new THREE.MeshLambertMaterial({color:0x6a1b9a}));m.rotation.x=Math.PI/2;m.position.set(q.p[0],q.p[1],zz+3);T3.qtg.add(m);});dia.add(T3.qtg);
  sc.add(dia);T3.dia=dia;
  /* nhãn */
  var lab=$('lab3');T3.lb=[];var addL=function(p,t,cls,qt){var zz=demZ(p[0],p[1]);if(isNaN(zz))zz=LV.dinh;var el=document.createElement('div');el.className='l3 '+(cls||'');el.textContent=t;lab.appendChild(el);T3.lb.push({p:p,z:zz+(qt?9:3),el:el,qt:qt});};
  addL(T3.sill,'Tràn xả lũ (ngưỡng +41,10)','big');
  V.nhan.forEach(function(n){if(/^cống lấy nước$|^Nhà quản lý$/i.test(n.t))addL(n.p,n.t.charAt(0).toUpperCase()+n.t.slice(1).toLowerCase());});
  V.axis.forEach(function(a){if(a[3]&&/^d(6|12|15|18)$/.test(a[3]))addL(a,a[3]+' · K0+'+f1(a[2]),'sm');});
  V.qt.forEach(function(q){if(/Giếng/.test(q.loai)&&/-1$/.test(q.ma)&&q.tuyen!=='QT03')addL(q.p,'Giếng '+q.tuyen,'qt',true);});
  addL([-420,180],'Lòng hồ','big');
  /* --- BIM (v0.1) --- */
  var bim=new THREE.Group();T3.g={};T3.pk=[];
  Object.keys(C.models).forEach(function(k){var M=C.models[k],P=M.place,g=new THREE.Group(),mc={};
    var mat=function(id){if(!mc[id]){var m=M.mats[id]||{c:'#9e9e9e',t:0};mc[id]=new THREE.MeshLambertMaterial({color:m.c,transparent:m.t>0,opacity:1-m.t/100,side:THREE.DoubleSide});}return mc[id];};
    M.els.forEach(function(e){var v=new Int32Array(b64d(e.v).buffer),f=new Uint32Array(b64d(e.f).buffer),ps=new Float32Array(v.length);
      for(var i=0;i<v.length;i+=3){var X=v[i]/100,Y=v[i+1]/100;ps[i]=P.o[0]+X*P.ax[0]+Y*P.ay[0];ps[i+1]=P.o[1]+X*P.ax[1]+Y*P.ay[1];ps[i+2]=v[i+2]/100;}
      var gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.BufferAttribute(ps,3));gg.setIndex(new THREE.BufferAttribute(f,1));
      var ms=[],st=0;e.mr.forEach(function(r,i){gg.addGroup(st*3,r[1]*3,i);ms.push(mat(r[0]));st+=r[1];});gg.computeVertexNormals();
      var mesh=new THREE.Mesh(gg,ms.length>1?ms:ms[0]);mesh.userData={k:k,e:e};g.add(mesh);T3.pk.push(mesh);});bim.add(g);T3.g[k]=g;});
  var gr=new THREE.GridHelper(1600,32,0xb4bfc5,0xcdd5da);gr.material.transparent=true;gr.material.opacity=.55;gr.material.fog=true;gr.rotation.x=Math.PI/2;gr.position.z=C.models.dap.bbox[0][2];bim.add(gr);
  T3.bwater=new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(C.lake_local.map(function(p){return new THREE.Vector2(p[0],p[1]);}))),new THREE.MeshLambertMaterial({color:0x3f8fbf,transparent:true,opacity:.55,side:THREE.DoubleSide}));
  Object.keys(T3.g).forEach(function(k){T3.g[k].visible=false;});gr.position.z=15;T3.pk=[];
  /* mặt nước ở chế độ BIM: dùng chung lưới và mặt nạ mặt nước của chế độ địa hình (chỉ trong lòng hồ, không phủ tràn) */
  T3.bwater=new THREE.Mesh(T3.wplane.geometry,T3.wplane.material);T3.bwater.renderOrder=2;T3.bwater.visible=$('wtog').checked;bim.add(T3.bwater);T3.rvb=new THREE.Group();bim.add(T3.rvb);sc.add(bim);T3.bim=bim;
  /* chọn */
  var ray=new THREE.Raycaster(),mv=new THREE.Vector2(),dn=null,NM={dap:'Đập đất',cong:'Cống lấy nước',tran:'Tràn xả lũ'};
  rd.domElement.addEventListener('pointerdown',function(e){dn=[e.clientX,e.clientY];});
  /* rê chuột: tọa độ VN-2000 (X = Đông, Y = Bắc) và Z đọc từ DEM đang hiển thị */
  var hv=null,tip=$('xyz3'),gx=function(v){var s=v.toFixed(2).split('.');return s[0].replace(/\B(?=(\d{3})+(?!\d))/g,'.')+','+s[1];};
  rd.domElement.addEventListener('pointermove',function(e){if(e.buttons){tip.hidden=true;return;}hv=e;if(hv.q)return;hv.q=1;requestAnimationFrame(function(){var ev=hv;hv=null;
    var b=rd.domElement.getBoundingClientRect(),r3=new THREE.Raycaster(),v2=new THREE.Vector2((ev.clientX-b.left)/b.width*2-1,-(ev.clientY-b.top)/b.height*2+1);r3.setFromCamera(v2,cam);
    if(T3.mode==='bim'){var hb=r3.intersectObjects(T3.rvb.children.filter(function(m){return m.visible&&m.userData.rv;}),false).filter(function(h){return T3.clipP.distanceToPoint(h.point)>=0;})[0];if(!hb){tip.hidden=true;return;}
      tip.innerHTML='X <b>'+gx(hb.point.x+V.O[0])+'</b><br>Y <b>'+gx(hb.point.y+V.O[1])+'</b><br>Z <b>'+sgn(hb.point.z)+' m</b> <span style="opacity:.7">· '+esc(hb.object.userData.rv.m)+'</span>';}
    else{var tg=[T3.p5,T3.terr,T3.wfl,T3.t23].filter(function(m){return m&&m.visible;}),h=r3.intersectObjects(tg,false)[0];if(!h){tip.hidden=true;return;}
    var px=h.point.x,py=h.point.y,src=h.object===T3.p5?'UAV 2026 (DEM 50 m)':h.object===T3.wfl?(V.bathy?'Đáy hồ (đo sâu PortCoast, +0,7 m)':'UAV 2026 (mặt nước lúc bay)'):h.object===T3.t23?'Địa hình UAV năm 2023 (PortCoast)'+(z23fi(h.point.x,h.point.y)?' (nội suy dưới tán rừng)':''):'UAV 2026',zd=h.object===T3.p5?p5Z(px,py):NaN;if(isNaN(zd))zd=h.point.z/T3.ex;
    var c=Math.round((px-DEM.x0)/DX),r=Math.round((DEM.y0-py)/DX),wet=h.object===T3.terr&&c>=0&&r>=0&&c<NX&&r<NY&&Wf[r*NX+c];if(h.object===T3.wfl&&!V.bathy)zd=DEM.flight_wl;if(h.object===T3.t23)zd=h.point.z/T3.ex;
    tip.innerHTML='X <b>'+gx(px+V.O[0])+'</b><br>Y <b>'+gx(py+V.O[1])+'</b><br>Z <b>'+sgn(zd)+' m</b> <span style="opacity:.7">· '+src+(wet?' (mép nước)':h.object===T3.wfl?' (không có đáy)':'')+'</span>';}
    tip.hidden=false;var tx=ev.clientX-b.left+14,ty=ev.clientY-b.top+14;if(tx+tip.offsetWidth>b.width-4)tx=ev.clientX-b.left-tip.offsetWidth-10;if(ty+tip.offsetHeight>b.height-4)ty=ev.clientY-b.top-tip.offsetHeight-10;tip.style.left=tx+'px';tip.style.top=ty+'px';});});
  rd.domElement.addEventListener('pointerleave',function(){tip.hidden=true;});
  rd.domElement.addEventListener('pointerup',function(e){if(!dn||Math.hypot(e.clientX-dn[0],e.clientY-dn[1])>4)return;var b=rd.domElement.getBoundingClientRect();mv.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);ray.setFromCamera(mv,cam);
    if(T3.mode==='dia'){var tg=[T3.p5,T3.terr,T3.wfl,T3.t23].filter(function(m){return m&&m.visible;}),h=ray.intersectObjects(T3.rv.visible?tg.concat(T3.rv.children):tg,false)[0];if(!h){$('pick').textContent='Không chọn được điểm địa hình.';return;}
      var px=h.point.x,py=h.point.y,pz=h.point.z/T3.ex,pr=projAxis(px,py),rvm=h.object.userData&&h.object.userData.rv;
      $('pick').innerHTML=(rvm?'<b>'+esc(rvm.m)+'</b> · '+{dap:'Đập đất',cong:'Cống + tháp van',tran:'Tràn xả lũ',nql:'Nhà quản lý'}[rvm.g]+rvEl(h)+' (Revit)<br>Cao độ điểm chọn ':(h.object===T3.wfl?'Mặt nước lúc bay 31/10 (không có đáy hồ): ':'Điểm chọn: cao độ '+(h.object===T3.p5?'DEM 50 m':'DEM 31/10')+' '))+'<b class="num">'+sgn(pz)+' m</b><br>Cách tim đập '+vn(f1(Math.abs(pr.o)))+' m về '+(pr.o<0?'thượng lưu':'hạ lưu')+', lý trình K0+'+vn(f1(pr.k))+(Math.abs(pr.o)<160&&pr.k>=0&&pr.k<=900?'<br><span class="note">Đã vẽ mặt cắt ngang tại lý trình này (bên dưới).</span>':'');
      if(Math.abs(pr.o)<160&&pr.k>=0&&pr.k<=900){T3.secK=pr.k;$('secKr').value=pr.k;$('secKv').textContent='K0+'+vn(f1(pr.k));secLine();secShow();drawSec();}render();return;}
    var hb=ray.intersectObjects(T3.rvb.children.filter(function(m){return m.visible&&m.userData.rv;}),true).filter(function(h){return T3.clipP.distanceToPoint(h.point)>=0;})[0];if(!hb){$('pick').textContent='Không chọn đối tượng nào.';return;}
    var rv=hb.object.userData.rv,pb=projAxis(hb.point.x,hb.point.y);$('pick').innerHTML='<b>'+esc(rv.m)+'</b> · '+GNM[rv.g]+' (Revit)'+rvEl(hb)+'<br>X '+vn((hb.point.x+V.O[0]).toFixed(2))+' · Y '+vn((hb.point.y+V.O[1]).toFixed(2))+' · Z <b class="num">'+sgn(hb.point.z)+' m</b><br>Cách tim đập '+vn(f1(Math.abs(pb.o)))+' m về '+(pb.o<0?'thượng lưu':'hạ lưu')+', lý trình K0+'+vn(f1(pb.k))+
      (rv.g==='dap'&&pb.k>=0?'<br><span class="note">Đã mở mặt cắt ngang tại lý trình này.</span>':'');
    if(rv.g==='dap'&&pb.k>=0&&pb.k<=V.axis[V.axis.length-1][2]){T3.secK=pb.k;$('secKr').value=pb.k;$('secKv').textContent='K0+'+vn(f1(pb.k));BM.tab='ngang';document.querySelectorAll('#secTabs button').forEach(function(q){q.classList.toggle('on',q.dataset.t==='ngang');});$('kRow').style.display='';secShow();drawSec();}});
  T3.r=rd;T3.sc=sc;T3.cam=cam;window.addEventListener('resize',resize3D);setMode(T3.mode);setWZ(S.wz||LV.MNDBT);secLine();setCtr('5');if(NOUAV&&$('uavtog').checked)setSurf('d23');}
/* thông tin phần tử Revit tại điểm bấm */
function rvEl(h){var m=h&&h.object&&h.object.userData.rv;if(!m||!T3.rvE||h.faceIndex==null)return '';var e=V.revit.els[T3.rvE[m.o/3+h.faceIndex]];if(!e)return '';
  return '<br><span class="note">'+esc(e[1])+' · '+esc(e[2]||'')+(e[3]?' : '+esc(e[3]):'')+' · ID Revit '+e[5]+'</span>';}
function loadRevit(THREE){var RV=V.revit;if(typeof DecompressionStream==='undefined'){$('rvnote').textContent='Trình duyệt thiếu DecompressionStream: không tải được mô hình Revit.';return;}
  if(RV.eb64)new Response(new Blob([b64d(RV.eb64)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(function(b){T3.rvE=new Uint16Array(b);});
  new Response(new Blob([b64d(RV.b64)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(function(buf){var q=new Int16Array(buf),k=RV.q,mc={},mcb={};
    RV.meshes.forEach(function(m){var p=new Float32Array(m.n*3);for(var i=0;i<m.n*3;i++)p[i]=q[m.o*3+i]*k;var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.computeVertexNormals();
      var key=m.c.join(',')+'/'+m.t;if(!mc[key])mc[key]=new THREE.MeshLambertMaterial({color:new THREE.Color(m.c[0]/255,m.c[1]/255,m.c[2]/255),transparent:m.t>0,opacity:1-m.t/100,side:THREE.DoubleSide});
      var me=new THREE.Mesh(g,mc[key]);me.userData={rv:m};T3.rv.add(me);
      var bb=[1e9,1e9,-1e9,-1e9];for(var j=0;j<p.length;j+=3){if(p[j]<bb[0])bb[0]=p[j];if(p[j+1]<bb[1])bb[1]=p[j+1];if(p[j]>bb[2])bb[2]=p[j];if(p[j+1]>bb[3])bb[3]=p[j+1];}(T3.rvd=T3.rvd||[]).push({m:m,p:p,bb:bb});
      if(!mcb[key])mcb[key]=new THREE.MeshLambertMaterial({color:mc[key].color,transparent:m.t>0,opacity:1-m.t/100,side:THREE.DoubleSide,clippingPlanes:[T3.clipP]});var mb=new THREE.Mesh(g,mcb[key]);mb.userData={rv:m};T3.rvb.add(mb);});
    rvOrtho();bimUI();tranWater3D();if(T3.mode==='bim')drawSec();$('rvnote').textContent=RV.meshes.length+' nhóm vật liệu, '+Math.round(RV.nv/3/1000)+' nghìn tam giác. Địa hình trong mặt bằng tràn được hạ xuống đáy máng Revit để thấy máng tràn (tắt Revit thì trả lại DEM gốc).';rvSurf();burnTran();render();})
  .catch(function(e){$('rvnote').textContent='Lỗi tải mô hình Revit: '+e.message;});}
function projAxis(x,y){var A=V.axis,best={d:1e9};for(var i=1;i<A.length;i++){var ax=A[i-1][0],ay=A[i-1][1],bx=A[i][0],by=A[i][1],dx=bx-ax,dy=by-ay,L2=dx*dx+dy*dy,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/L2)),qx=ax+dx*t,qy=ay+dy*t,d=Math.hypot(x-qx,y-qy);
  if(d<best.d){var Ls=Math.sqrt(L2),o=((x-ax)*dy-(y-ay)*dx)/Ls;best={d:d,k:A[i-1][2]+(A[i][2]-A[i-1][2])*t,o:o};}}return best;}
function axisAt(k){var A=V.axis;for(var i=1;i<A.length;i++)if(k<=A[i][2]||i===A.length-1){var t=(k-A[i-1][2])/(A[i][2]-A[i-1][2]),dx=A[i][0]-A[i-1][0],dy=A[i][1]-A[i-1][1],L=Math.hypot(dx,dy);return {x:A[i-1][0]+dx*t,y:A[i-1][1]+dy*t,nx:dy/L,ny:-dx/L};}}
function transect(k){var a=axisAt(k),o=[];for(var s=-110;s<=110;s+=1.5){var z=demZ(a.x+a.nx*s,a.y+a.ny*s);o.push([s,z]);}return o;}
function secLine(){if(!T3.secLine)return;var a=axisAt(T3.secK),pts=transect(T3.secK).filter(function(p){return !isNaN(p[1]);}).map(function(p){return new window.THREE.Vector3(a.x+a.nx*p[0],a.y+a.ny*p[0],p[1]+0.8);});
  if(pts.length<2)return;T3.secLine.geometry.setFromPoints(pts);T3.secLine.visible=T3.mode==='dia';render();}
/* chế độ BIM: mặt cắt + thông số nổi trên khung 3D (không phải lăn xuống) */
var OVH={};function ovLayout(on){var th=$('three'),sc=$('secCard'),pr=$('ovR');if(!OVH.sc){OVH.sc=document.createComment('sec');sc.parentNode.insertBefore(OVH.sc,sc);OVH.st=document.createComment('st');var s3=$('st3blk');s3.parentNode.insertBefore(OVH.st,s3);}
  th.classList.toggle('big',on);sc.classList.toggle('ov',on);if(on){th.appendChild(sc);}else{OVH.sc.parentNode.insertBefore(sc,OVH.sc.nextSibling);}pr.hidden=true;$('st3blk').hidden=on;resize3D();}
function setMode(m){T3.mode=m;if(T3.sc&&T3.sc.fog){T3.sc.fog.near=m==='bim'?700:2500;T3.sc.fog.far=m==='bim'?2600:9000;}document.querySelectorAll('#m3seg button').forEach(function(b){b.classList.toggle('on',b.dataset.m===m);});$('m3dia').hidden=m!=='dia';$('m3bim').hidden=m!=='bim';
  $('n3').innerHTML=m==='dia'?chip('Thật')+' Thân đập: '+esc(P5.nguon)+'. '+esc(P5.ghi)+' Lòng hồ: '+esc(DEM.nguon)+'. '+esc(DEM.ghi)+' '+esc(DEM.mat_nuoc_bay.ghi)+' Ảnh phủ: '+esc(V.ortho.nguon)+'; thân đập '+esc(V.ortho50.nguon.replace('Ảnh trực giao UAV 31/10/2026, ',''))+'. So sánh 2023: '+esc(L23.nguon)+'. '+esc(L23.ghi)+' '+chip('Thật')+' '+esc(V.revit.nguon)+' '+chip('Mô phỏng')+' Tim đập, tràn, thiết bị lấy từ bản vẽ và căn theo DEM: '+esc(V.align.ghi)+' Mặt nước: các ô thấp hơn mực nước, liên thông với lòng hồ, chặn tại tim đập và ngưỡng tràn.'
    :chip('Thật')+' Mô hình 3D tổng thể đầu mối (Revit: đập đất, cống + tháp van, tràn xả lũ), đặt đúng tọa độ VN-2000 theo DEM. '+esc(V.revit.nguon)+' Mặt cắt bên dưới được cắt trực tiếp từ lưới tam giác của mô hình, không vẽ tay. Mặt nước: vùng lòng hồ thấp hơn mực nước đang chọn, cùng mặt nạ với chế độ địa hình (không phủ lên tràn).';
  if(!T3.r)return;T3.dia.visible=m==='dia';T3.bim.visible=m==='bim';T3.secLine.visible=m==='dia';
  if(m==='dia'){T3.dia.scale.z=T3.ex;T3.cam.position.set(560,-620,380*T3.ex/2+120);T3.ct.target.set(-180,140,32*T3.ex);}
  else{T3.cam.position.set(560,-520,420);T3.ct.target.set(-30,60,30);}
  T3.ct.update();stats3(S.wz||LV.MNDBT);$('secH').textContent='Mặt cắt ngang đập theo UAV 2026';$('secTabs').hidden=m!=='bim';ovLayout(true);$('kRow').style.display=(m==='dia'||BM.tab==='ngang'||BM.tab==='doc')?'':'none';$('secLeg').innerHTML='';$('secTbl').innerHTML='';render();drawSec();bimClip();}
document.querySelectorAll('#m3seg button').forEach(function(b){b.onclick=function(){setMode(b.dataset.m);};});
function resize3D(){if(!T3.r)return;var b=$('three'),W=b.clientWidth,H=b.clientHeight;if(!W||!H)return;T3.cam.aspect=W/H;if(b.classList.contains('big')&&!$('secCard').classList.contains('min'))T3.cam.setViewOffset(W,H,0,Math.round(H*0.24),W,H);else T3.cam.clearViewOffset();T3.cam.updateProjectionMatrix();T3.r.setSize(W,H);render();}
$('wtog').onchange=function(){if(T3.wplane){T3.wplane.visible=this.checked;T3.bwater.visible=this.checked&&!BM.solo;}render();};
/* chỉ mục tam giác DEM 31/10: bỏ phần DEM 50 m (nếu bật) và khoét chỗ tràn Revit (nếu bật Revit) */
function setTerrIdx(){var u=T3.terr.userData,d5=$('d50tog').checked;T3.terr.geometry.setIndex(new window.THREE.Uint32BufferAttribute(d5?u.rawCut:u.rawFull,1));}
function tex23(G){var S=2,c1=document.createElement('canvas');c1.width=G.nx;c1.height=G.ny;var g1=c1.getContext('2d'),im=g1.createImageData(G.nx,G.ny),D=im.data,Z=G.Z,nx=G.nx;
  for(var r=1;r<G.ny-1;r++)for(var k=1;k<nx-1;k++){var i=r*nx+k,z=Z[i];if(isNaN(z))continue;var zl=Z[i-1],zr=Z[i+1],zu=Z[i-nx],zd=Z[i+nx];if(isNaN(zl))zl=z;if(isNaN(zr))zr=z;if(isNaN(zu))zu=z;if(isNaN(zd))zd=z;
    var dzx=(zr-zl)/(2*G.d)*2,dzy=(zu-zd)/(2*G.d)*2,sh=Math.max(0,(dzx*0.6-dzy*0.6+1)/Math.sqrt(dzx*dzx+dzy*dzy+1)/Math.sqrt(1.72)),col=hyp(z),f=0.62+0.6*sh,o=i*4;
    D[o]=Math.min(255,col[0]*f);D[o+1]=Math.min(255,col[1]*f);D[o+2]=Math.min(255,col[2]*f);D[o+3]=255;}
  g1.putImageData(im,0,0);var c=document.createElement('canvas');c.width=nx*S;c.height=G.ny*S;var g=c.getContext('2d');g.imageSmoothingEnabled=true;g.drawImage(c1,0,0,c.width,c.height);g.lineCap='round';
  var t=function(z1,z2,lv){return (lv-z1)/(z2-z1);},L=[[],[]];
  for(var r=0;r<G.ny-1;r++)for(var k=0;k<nx-1;k++){var i=r*nx+k,a=Z[i],b=Z[i+1],cc=Z[i+nx+1],dd=Z[i+nx];if(isNaN(a)||isNaN(b)||isNaN(cc)||isNaN(dd))continue;
    var lo=Math.min(a,b,cc,dd),hi=Math.max(a,b,cc,dd);for(var lv=Math.ceil(lo);lv<=hi;lv++){if(lv===lo)continue;var P=[];
      if((a-lv)*(b-lv)<0)P.push(k+t(a,b,lv),r);if((b-lv)*(cc-lv)<0)P.push(k+1,r+t(b,cc,lv));if((dd-lv)*(cc-lv)<0)P.push(k+t(dd,cc,lv),r+1);if((a-lv)*(dd-lv)<0)P.push(k,r+t(a,dd,lv));
      if(P.length<4)continue;var q=L[lv%5===0?1:0];for(var s=0;s+3<P.length;s+=4)q.push(P[s],P[s+1],P[s+2],P[s+3]);}}
  [[0,'rgba(70,45,20,.55)',1.1],[1,'rgba(55,30,10,.95)',2.4]].forEach(function(o){var q=L[o[0]];g.strokeStyle=o[1];g.lineWidth=o[2];g.beginPath();for(var s=0;s<q.length;s+=4){g.moveTo((q[s]+.5)*S,(q[s+1]+.5)*S);g.lineTo((q[s+2]+.5)*S,(q[s+3]+.5)*S);}g.stroke();});
  var T=new window.THREE.CanvasTexture(c);T.anisotropy=T3.r?T3.r.capabilities.getMaxAnisotropy():4;if(window.THREE.SRGBColorSpace)T.colorSpace=window.THREE.SRGBColorSpace;return T;}
/* địa hình 2023 (bóc địa hình, +0,7 m) trong 3D: lưới 3 m đầy đủ, ảnh màu theo cao độ + bóng đổ + đồng mức 1 m (đậm mỗi 5 m) */
function build23(cb){if(T3.t23){cb();return;}load23w(function(G){var THREE=window.THREE,nx=G.nx,ny=G.ny,pos=new Float32Array(nx*ny*3),uv=new Float32Array(nx*ny*2),idx=[],ok=new Uint8Array(nx*ny);
  for(var r=0;r<ny;r++)for(var c=0;c<nx;c++){var i=r*nx+c,z=G.Z[i];pos[i*3]=G.x0+(c+.5)*G.d;pos[i*3+1]=G.y0-(r+.5)*G.d;pos[i*3+2]=isNaN(z)?0:z;uv[i*2]=(c+.5)/nx;uv[i*2+1]=1-(r+.5)/ny;if(!isNaN(z))ok[i]=1;}
  for(var r=0;r<ny-1;r++)for(var c=0;c<nx-1;c++){var i=r*nx+c;if(ok[i]&&ok[i+1]&&ok[i+nx]&&ok[i+nx+1])idx.push(i,i+nx,i+1,i+1,i+nx,i+nx+1);}
  var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(new THREE.Uint32BufferAttribute(idx,1));g.computeVertexNormals();
  var tx=tex23(G);T3.t23=new THREE.Mesh(g,new THREE.MeshLambertMaterial({map:tx,emissive:0x8a8a8a,emissiveMap:tx}));T3.t23.visible=false;T3.terr.parent.add(T3.t23);burn23();cb();});}
var NOUAV=true; /* v0.9: bỏ hiển thị địa hình UAV cũ (DEM 4,7 m + DEM 50 m) trong 3D, chờ làm lại; lưới vẫn dùng nội bộ cho mực nước */
function set23(){var on=$('d23tog').checked;['d50tog','d31tog'].forEach(function(k){$(k).checked=NOUAV?false:!on;});if(!V.bathy){$('wfltog').checked=!on;if(T3.wfl)T3.wfl.visible=!on;}
  if(on)build23(function(){T3.t23.visible=true;if($('phtog').checked){$('phtog').checked=false;setTex();}setLayers();});else{if(T3.t23)T3.t23.visible=false;setLayers();}}
function ctr3(){if(T3.ctr||!T3.terr)return;var THREE=window.THREE,P=[[],[]],t=function(z1,z2,l){return (l-z1)/(z2-z1);};
  for(var r=0;r<NY-1;r++)for(var c=0;c<NX-1;c++){var i=r*NX+c,a=Ze[i],b=Ze[i+1],cc=Ze[i+NX+1],dd=Ze[i+NX];if(!(a===a&&b===b&&cc===cc&&dd===dd))continue;if(NOUAV&&!(Wf[i]&&Wf[i+1]&&Wf[i+NX]&&Wf[i+NX+1]))continue;var lo=Math.min(a,b,cc,dd),hi=Math.max(a,b,cc,dd);
    for(var lv=Math.ceil(lo);lv<=hi;lv++){if(lv===lo)continue;var q=[];if((a-lv)*(b-lv)<0)q.push(c+t(a,b,lv),r);if((b-lv)*(cc-lv)<0)q.push(c+1,r+t(b,cc,lv));if((dd-lv)*(cc-lv)<0)q.push(c+t(dd,cc,lv),r+1);if((a-lv)*(dd-lv)<0)q.push(c,r+t(a,dd,lv));
      if(q.length<4)continue;var o=P[lv%5===0?1:0],zz=lv+0.25;o.push(DEM.x0+q[0]*DX,DEM.y0-q[1]*DX,zz,DEM.x0+q[2]*DX,DEM.y0-q[3]*DX,zz);}}
  var mk=function(arr,col,op){var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(arr),3));return new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:col,transparent:true,opacity:op,depthWrite:false}));};
  T3.ctr=new THREE.Group();T3.ctrMin=mk(P[0],0x3a2a18,0.35);T3.ctrMaj=mk(P[1],0x2a1a0c,0.75);T3.ctr.add(T3.ctrMin);T3.ctr.add(T3.ctrMaj);T3.ctr.renderOrder=3;T3.terr.parent.add(T3.ctr);}
function setCtr(k){T3.ctrK=k;document.querySelectorAll('#ctr3 button').forEach(function(b){b.classList.toggle('on',b.dataset.c===k);});if(k!=='0')ctr3();if(T3.ctr){T3.ctr.visible=k!=='0'&&T3.terr.visible;T3.ctrMin.visible=k==='1';}render();}
function setLayers(){if(!T3.terr)return;var d5=$('d50tog').checked;T3.p5.visible=d5;T3.terr.visible=$('d31tog').checked;if(T3.ctr)T3.ctr.visible=T3.terr.visible&&T3.ctrK!=='0';setTerrIdx();render();drawSec();}
/* độ trong suốt địa hình: nhìn xuyên thấy phần công trình nằm trong đất (cống dưới thân đập, móng tràn) */
function setOpac(){var op=1-$('topac').value/100;$('topacv').textContent=$('topac').value+' %';[T3.terr,T3.p5,T3.wfl].forEach(function(m){if(!m)return;m.material.transparent=op<1;m.material.opacity=op;m.material.depthWrite=op>=1;m.material.needsUpdate=true;});render();}
/* hạ địa hình trong mặt bằng tràn Revit xuống đáy máng: DEM 4,7 m (gồm cây) phủ kín máng tràn */
function burnTran(){var u=T3.terr.userData,ZR=new Float32Array(NX*NY).fill(NaN),n=0;T3.rv.children.forEach(function(me){var m=me.userData.rv;if(!m||m.g!=='tran')return;var p=me.geometry.attributes.position.array;
  for(var t=0;t<p.length;t+=9){var ax=p[t],ay=p[t+1],az=p[t+2],bx=p[t+3],by=p[t+4],bz=p[t+5],cx=p[t+6],cy=p[t+7],cz=p[t+8],d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(d)<1e-6)continue;
    var c0=Math.max(0,Math.floor((Math.min(ax,bx,cx)-DEM.x0)/DX)),c1=Math.min(NX-1,Math.ceil((Math.max(ax,bx,cx)-DEM.x0)/DX)),r0=Math.max(0,Math.floor((DEM.y0-Math.max(ay,by,cy))/DX)),r1=Math.min(NY-1,Math.ceil((DEM.y0-Math.min(ay,by,cy))/DX));
    for(var r=r0;r<=r1;r++)for(var c=c0;c<=c1;c++){var x=DEM.x0+c*DX,y=DEM.y0-r*DX,l1=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/d,l2=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/d,l3=1-l1-l2;
      if(l1>=-0.15&&l2>=-0.15&&l3>=-0.15){var z=l1*az+l2*bz+l3*cz,i=r*NX+c;if(isNaN(ZR[i])||z<ZR[i])ZR[i]=z;}}}});
  var pos=T3.terr.geometry.attributes.position.array;u.z0=new Float32Array(NX*NY);u.zb=new Float32Array(NX*NY);
  u.bl=new Float32Array(NX*NY).fill(NaN);for(var i=0;i<NX*NY;i++){u.z0[i]=pos[i*3+2];u.zb[i]=isNaN(ZR[i])?pos[i*3+2]:Math.min(pos[i*3+2],ZR[i]-0.3);if(!isNaN(ZR[i]))u.bl[i]=ZR[i]-0.3;if(u.zb[i]<u.z0[i])n++;}
  T3.nBurn=n;applyBurn();}
/* hạ mặt địa hình 2023 trong mặt bằng tràn + kênh hạ lưu (dùng cùng lưới cao độ hạ của DEM 31/10) */
function burn23(){var m=T3.t23,u=T3.terr&&T3.terr.userData;if(!m||!u||!u.bl)return;var p=m.geometry.attributes.position.array,on=$('rvtog').checked;if(!m.userData.z0){m.userData.z0=new Float32Array(p.length/3);for(var i=0;i<p.length/3;i++)m.userData.z0[i]=p[i*3+2];}
  for(var i=0;i<p.length/3;i++){var z=m.userData.z0[i];if(on){var c=(p[i*3]-DEM.x0)/DX,r=(DEM.y0-p[i*3+1])/DX,c0=Math.floor(c),r0=Math.floor(r),b=NaN;for(var dr=0;dr<2;dr++)for(var dc=0;dc<2;dc++){var cc=c0+dc,rr=r0+dr;if(cc<0||rr<0||cc>=NX||rr>=NY)continue;var v=u.bl[rr*NX+cc];if(!isNaN(v)&&!(v>=b))b=v;}if(!isNaN(b)&&b<z)z=b;}p[i*3+2]=z;}
  m.geometry.attributes.position.needsUpdate=true;m.geometry.computeVertexNormals();}
function applyBurn(){burn23();var u=T3.terr.userData;if(!u.zb)return;var on=$('rvtog').checked,g=T3.terr.geometry,pos=g.attributes.position.array;for(var i=0;i<NX*NY;i++)pos[i*3+2]=on?u.zb[i]:u.z0[i];
  g.attributes.position.needsUpdate=true;g.setIndex(new window.THREE.Uint32BufferAttribute(u.rawFull.concat(T3.wfl?Array.prototype.slice.call(T3.wfl.geometry.index.array):[]),1));g.computeVertexNormals();setTerrIdx();}
function goTo(k){if(k==='nql'&&T3.rv&&window.THREE){var THREE=window.THREE,bx=new THREE.Box3();T3.rv.children.forEach(function(me){if(me.userData.rv&&me.userData.rv.g==='nql')bx.expandByObject(me);});if(!bx.isEmpty()){var e0=T3.mode==='bim'?1:T3.ex,c=bx.getCenter(new THREE.Vector3()),r=Math.max(bx.max.x-bx.min.x,bx.max.y-bx.min.y);
  if(T3.mode==='bim'){var s=T3.rvb.children.filter(function(m){return m.userData.rv&&m.userData.rv.g==='nql'&&!m.visible;});if(s.length){setSolo('nql');return;}}
  T3.cam.position.set(c.x+r*0.8,c.y-r*0.95,c.z+r*0.75);T3.ct.target.set(c.x,c.y,c.z);T3.ct.update();render();}return;}if(k==='kenh'&&T3.cam&&window.Z23W&&T3.rvd){var K=kenhHD(),A=K.S[0],M=K.S[Math.floor(K.S.length*0.45)],e0=T3.mode==='bim'?1:T3.ex,dx=M.x-A.x,dy=M.y-A.y,l=Math.hypot(dx,dy);T3.cam.position.set(A.x-dx/l*60+dy/l*90,A.y-dy/l*60-dx/l*90,70*e0);T3.ct.target.set(M.x,M.y,M.zb*e0);T3.ct.update();render();return;}var P={dap:[260,-260,150,-10,60,40],tran:[60,330,95,-40,495,38],cong:[90,-260,80,15,-168,35],ho:[560,-620,500,-180,140,32]}[k];if(!P||!T3.cam)return;
  var e=T3.mode==='bim'?1:T3.ex;T3.cam.position.set(P[0],P[1],P[2]*e);T3.ct.target.set(P[3],P[4],P[5]*e);T3.ct.update();render();}
$('topac').oninput=setOpac;$('rvsurf').onchange=function(){rvSurf();render();};document.querySelectorAll('#goto button').forEach(function(b){b.onclick=function(){goTo(b.dataset.k);};});$('d23tog').onchange=set23;
function setSurf(k){document.querySelectorAll('#surf button').forEach(function(b){b.classList.toggle('on',b.dataset.s===k);});
  if(k==='d23'){if(!$('d23tog').checked){$('d23tog').checked=true;set23();}return;}if($('d23tog').checked){$('d23tog').checked=false;set23();}$('phtog').checked=k==='ph';if(T3.terr)setTex();}
document.querySelectorAll('#surf button').forEach(function(b){b.onclick=function(){if(!$('uavtog').checked)return;setSurf(b.dataset.s);};});
$('uavtog').onchange=function(){var on=this.checked;$('uavOpt').style.opacity=on?'':'.45';document.querySelectorAll('#surf button').forEach(function(b){b.disabled=!on;});if(on){var b=document.querySelector('#surf button.on')||document.querySelector('#surf button');setSurf(b.dataset.s);}else if($('d23tog').checked){$('d23tog').checked=false;set23();}};document.querySelectorAll('#ctr3 button').forEach(function(b){b.onclick=function(){setCtr(b.dataset.c);};});$('d50tog').onchange=setLayers;$('d31tog').onchange=setLayers;$('wfltog').onchange=function(){if(T3.wfl){T3.wfl.visible=this.checked;render();}};
$('lbtog').onchange=render;$('phtog').onchange=function(){if(T3.terr)setTex();};$('orttog').onchange=function(){setOrt(this.checked?0.9:0);};$('rvtog').onchange=function(){if(T3.rv)T3.rv.visible=this.checked;if(T3.terr)applyBurn();render();};$('qttog').onchange=function(){if(T3.qtg)T3.qtg.visible=this.checked;render();};
$('ex').oninput=function(){T3.ex=+this.value;$('exv').textContent='×'+vn(this.value);if(T3.dia){T3.dia.scale.z=T3.ex;T3.ct.target.z=32*T3.ex;T3.ct.update();}render();};
$('wz').min=LV.MNC-1;$('wz').max=46;$('wz').value=LV.MNDBT;$('wzv').textContent=sgn(LV.MNDBT);
$('wzp').innerHTML=[['MNC',LV.MNC],['MNDBT',LV.MNDBT],['MNLTK (P=1%)',LV.MNLTK],['MNLKT (P=0,2%)',LV.MNLKT],['PMF',LV.MNPMF],['Đỉnh đập',LV.dinh],['Đo '+dmy(MNL[0]),Zlast]].map(function(p){return '<button class="btn sm" data-z="'+p[1]+'">'+p[0]+' <span class="num">'+m2(p[1])+'</span></button>';}).join('');
(function(){var d=$('mtDrawer'),o=$('mtOpen'),cl=function(){d.hidden=true;o.focus();};o.onclick=function(){d.hidden=false;$('mtClose').focus();};$('mtClose').onclick=cl;document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!d.hidden)cl();});
  setTimeout(function(){var n=$('mt').querySelectorAll('tbody tr, tr').length;$('mtN').textContent=n?'('+Math.max(0,n-1)+')':'';},3000);})();
$('wbThu').onclick=function(){var t=$('wbar').classList.toggle('thu');this.textContent=t?'Mở rộng ▸':'Thu gọn ▾';this.setAttribute('aria-expanded',String(!t));try{localStorage.setItem('ht_wbmo',t?'':'1');}catch(e){}if(typeof resize3D==='function')resize3D();};try{if(localStorage.getItem('ht_wbmo')){$('wbar').classList.remove('thu');$('wbThu').textContent='Thu gọn ▾';$('wbThu').setAttribute('aria-expanded','true');}}catch(e){}
$('wzp').onclick=function(e){var b=e.target.closest('button');if(b){stopFl();delete $('wzmax').dataset.follow;setWZ(+b.dataset.z);}};
var wzRaf=0;
function mocZ(z){return z<LV.MNC?['Dưới MNC','bad']:z<LV.MNDBT?['Giữa MNC và MNDBT','good']:z<LV.MNLTK?['Trên MNDBT, dưới MNLTK','warn']:z<LV.MNLKT?['Trên MNLTK, dưới MNLKT','bad']:z<LV.dinh?['Trên MNLKT','bad']:['Trên đỉnh đập','bad'];}
function wbStats(z){var p=S.p;$('wz').style.setProperty('--wzc',gzCol(z));if(!p||!window.HTSIM)return;var m=mocZ(z),V37=HTSIM.vol(DEM.flight_wl,p)/1e6,Vz=HTSIM.vol(z,p)/1e6;$('wbm').textContent=m[0];$('wbm').className='mz '+m[1];
  $('wbs').innerHTML='<span>F theo Z–F–V<b class="num">'+vn((HTSIM.area(z,p)/1e4).toFixed(1))+' ha</b></span><span>V theo Z–F–V<b class="num">'+vn(Vz.toFixed(2))+' tr.m³</b></span>'+
   (T3.wF!=null&&V.bathy?'<span>F địa hình 3D<b class="num">'+vn((T3.wF*100).toFixed(1))+' ha</b></span><span>V địa hình 3D<b class="num">'+vn(T3.wV.toFixed(2))+' tr.m³</b></span>':T3.wF!=null&&z>DEM.flight_wl?'<span title="Đếm trực tiếp trên địa hình 3D (UAV 2026 + PortCoast 2023). Dưới +'+m2(DEM.flight_wl)+' chưa có số liệu đáy hồ nên chỉ so phần nước phía trên mức này.">F địa hình 3D<b class="num">'+vn((T3.wF*100).toFixed(1))+' ha</b></span><span title="V phần trên +'+m2(DEM.flight_wl)+': địa hình 3D / bảng Z–F–V">V trên +'+m2(DEM.flight_wl)+' (3D / Z–F–V)<b class="num">'+vn(T3.wV.toFixed(2))+' / '+vn((Vz-V37).toFixed(2))+' tr.m³</b></span>':'')+
   '<span>Q tràn<b class="num">'+vn(HTSIM.qTran(z,p).toFixed(1))+' m³/s</b></span><span>Dư cao tới đỉnh đập<b class="num">'+vn((LV.dinh-z).toFixed(2))+' m</b></span>';}
function setWZ(z){S.wz=z;$('wz').value=z;$('gwz').value=z;$('gwz').style.setProperty('--wzc',gzCol(z));var gm=mocZ(z);$('gwzm').textContent=gm[0];$('gwzm').className='mz '+gm[1];var gs=$('gwzp');gs.value=[].some.call(gs.options,function(o){return Math.abs(+o.value-z)<0.001;})?String(+[].filter.call(gs.options,function(o){return Math.abs(+o.value-z)<0.001;})[0].value):'';$('wzv').textContent=sgn(z);wbStats(z);if(typeof map!=='undefined'&&map&&typeof gFlood==='function')gFlood(z);
  if(T3.r){cancelAnimationFrame(wzRaf);wzRaf=requestAnimationFrame(function(){var n=waterMask(z);waterUpd(z);T3.wA=n*DX*DX/1e6;wbStats(z);stats3(z);render();});}
  stats3(z);if($('chSec').offsetParent)drawSec();if(typeof BM==="object"&&BM){cancelAnimationFrame(BM.fwr);BM.fwr=requestAnimationFrame(function(){tranWater3D();});}}
function stats3(z){var p=S.p,F=HTSIM.area(z,p)/1e6,Vv=HTSIM.vol(z,p)/1e6,Vc=HTSIM.vol(LV.MNC,p)/1e6,Vb=HTSIM.vol(LV.MNDBT,p)/1e6,h=Math.max(0,z-LV.nguong),Q=HTSIM.qTran(z,p);
  var it=[['Mực nước',sgn(z)+' m'],['Dung tích (Z–F–V 2023)',m2(Vv)+' tr.m³'],['Diện tích mặt hồ (bảng)',m2(F*100)+' ha'],['Dung tích hữu ích',z<=LV.MNC?'0 %':Math.round(Math.min(100,(Vv-Vc)/(Vb-Vc)*100))+' %'],
    ['Cột nước tràn',m2(h)+' m'],['Q tràn (B 40, m 0,385)',vn(f1(Q))+' m³/s'],['Dư cao tới đỉnh đập',m2(LV.dinh-z)+' m'],['Mặt nước 3D (DEM)',T3.wA!=null&&T3.mode==='dia'?m2(T3.wA*100)+' ha':'–']];
  $('st3').innerHTML=it.map(function(a){return '<div><span class="note">'+a[0]+'</span><b class="num">'+a[1]+'</b></div>';}).join('')+'<p class="note" style="grid-column:1/3">'+(z>LV.dinh?'<span class="chip bad">Trên đỉnh đập</span> ':z>LV.MNDBT?'<span class="chip warn">Tràn đang xả</span> ':'')+(V.bathy?'':z<DEM.flight_wl?'Dưới mực nước lúc bay UAV (+'+m2(DEM.flight_wl)+'): DEM không có đáy hồ, mặt nước 3D chỉ tượng trưng. ':'')+'Diện tích mặt nước 3D chỉ đáng tin trên +'+m2(DEM.flight_wl)+' m và trong phạm vi bay chụp.'+(z>V.zfv.Z[V.zfv.Z.length-1]?' Trên 45 m: bảng Z–F–V ngoại suy.':'')+'</p>';}
(function(){var g=$('gwz');g.min=$('wz').min;g.max=$('wz').max;g.value=$('wz').value;
 g.oninput=function(){stopFl();delete $('wzmax').dataset.follow;setWZ(parseFloat(this.value));};
 var s=$('gwzp');s.innerHTML='<option value="">Chọn mốc…</option>'+[].map.call($('wzp').querySelectorAll('button'),function(b){return '<option value="'+b.dataset.z+'">'+b.textContent+'</option>';}).join('');
 s.onchange=function(){if(this.value!==''){stopFl();delete $('wzmax').dataset.follow;setWZ(+this.value);}};
 var f=$('flb').querySelectorAll('button'),gf=$('gflb');[].forEach.call(f,function(b,i){var c=document.createElement('button');c.className='btn sm';c.textContent=b.textContent.replace('Lũ ','');c.onclick=function(){f[i].click();};gf.appendChild(c);});})();
$('wz').oninput=function(){stopFl();delete $('wzmax').dataset.follow;setWZ(parseFloat(this.value));};
$('wzmax').onclick=function(){stopFl();this.dataset.follow=1;if(S.res)setWZ(S.res.Zmax);};
/* diễn biến lũ thiết kế trong 3D */
var FL=null;
function stopFl(){if(FL){cancelAnimationFrame(FL.raf);FL=null;$('hud3').hidden=true;}}
function playFl(k){stopFl();var q=Object.assign({},S.p,{qin:V.lu[k],kq:1,dt:60,hours:36,congOpen:false}),r=HTSIM.run([],1,LV.MNDBT,q);FL={k:k,r:r,t0:performance.now(),dur:12000};drawFl();
  var step=function(now){if(!FL)return;var f=Math.min(1,(now-FL.t0)/FL.dur),t=f*r.t[r.t.length-1],i=0;while(i<r.t.length-2&&r.t[i+1]<t)i++;
    var a=(t-r.t[i])/((r.t[i+1]-r.t[i])||1),z=r.Z[i]+(r.Z[i+1]-r.Z[i])*a,qi=r.Qin[i]+(r.Qin[i+1]-r.Qin[i])*a,qt=r.Qt[i]+(r.Qt[i+1]-r.Qt[i])*a;
    $('hud3').hidden=false;$('hud3').innerHTML='<b>'+LU[k]+'</b> · t = '+vn(f1(t))+' h · Z = <b class="num">'+sgn(z)+' m</b> · Q đến '+Math.round(qi)+' · Q tràn '+Math.round(qt)+' m³/s';
    setWZ(z);FL.t=t;drawFl();if(f<1)FL.raf=requestAnimationFrame(step);else{$('hud3').innerHTML+=' · Zmax '+sgn(r.Zmax)+' m';FL=null;}};FL.raf=requestAnimationFrame(step);}
function drawFl(){var cv=$('chFl');if(!cv.offsetParent||!FL)return;var o=setup(cv),x=o.x,W=o.w,H=o.h,r=FL.r,tm=r.t[r.t.length-1],qm=Math.max.apply(null,r.Qin)*1.05,L=4,pw=W-8,ph=H-14;x.clearRect(0,0,W,H);
  var X=function(t){return L+t/tm*pw;},YQ=function(q){return 4+ph-q/qm*ph;},zl=LV.MNDBT-0.2,zh=Math.max(LV.tcs,r.Zmax)+0.2,YZ=function(z){return 4+ph-(z-zl)/(zh-zl)*ph;};
  [[r.Qin,'--water',YQ],[r.Qt,'--warn',YQ],[r.Z,'--acc',YZ]].forEach(function(s){x.strokeStyle=css(s[1]);x.lineWidth=1.5;x.beginPath();r.t.forEach(function(t,i){i?x.lineTo(X(t),s[2](s[0][i])):x.moveTo(X(t),s[2](s[0][i]));});x.stroke();});
  x.strokeStyle=css('--ink');x.beginPath();x.moveTo(X(FL.t||0),2);x.lineTo(X(FL.t||0),H-12);x.stroke();x.font='10px system-ui';x.fillStyle=css('--mute');x.fillText('0 h',2,H-1);x.fillText(Math.round(tm)+' h',W-26,H-1);}
$('flb').onclick=function(e){var b=e.target.closest('button');if(!b)return;if(b.dataset.k)playFl(b.dataset.k);else stopFl();};
/* mặt cắt */
function drawSec(){var cv=$('chSec');if(!cv.offsetParent)return;var sc=$('secCard');window._cssEl=sc.classList.contains('ov')?sc:null;try{if(T3.mode==='dia')drawSecDia();else drawSecBIM();}finally{window._cssEl=null;}}
function drawSecDia(){
  var cv=$('chSec'),o=setup(cv),x=o.x,W=o.w,H=o.h;x.clearRect(0,0,W,H);var k=T3.secK,tr=Ze?transect(k):[];
  var pts=tr.filter(function(p){return !isNaN(p[1]);}),a23=axisAt(k),p23=[];for(var s2=-110;s2<=110;s2+=1.5){var zz3=z23(a23.x+a23.nx*s2,a23.y+a23.ny*s2);p23.push([s2,zz3]);}
  var all=pts.concat(p23.filter(function(p){return !isNaN(p[1]);}));if(!all.length)all=[[0,LV.MNC],[0,LV.tcs]];var x0=-110,x1=110,z0=Math.floor(Math.min.apply(null,all.map(function(p){return p[1];}))-1),z1=Math.max(LV.tcs,Math.max.apply(null,all.map(function(p){return p[1];})))+1;
  var L=36,R=8,T=12,B=22,sx=(W-L-R)/(x1-x0),sz=(H-T-B)/(z1-z0),X=function(v){return L+(v-x0)*sx;},Z=function(v){return H-B-(v-z0)*sz;};
  x.font='10px system-ui';for(var z=Math.ceil(z0/5)*5;z<=z1;z+=5){x.strokeStyle=css('--line');x.beginPath();x.moveTo(L,Z(z));x.lineTo(W-R,Z(z));x.stroke();x.fillStyle=css('--mute');x.fillText(z,4,Z(z)+3);}
  for(var s=-100;s<=100;s+=50){x.fillStyle=css('--mute');x.fillText(s,X(s)-8,H-8);}
  var wz=S.wz||LV.MNDBT,crest=null;pts.forEach(function(p){if(Math.abs(p[0])<15&&(!crest||p[1]>crest[1]))crest=p;});
  var wEnd=crest?crest[0]:0;for(var i=pts.length-1;i>=0;i--){if(pts[i][0]<wEnd&&pts[i][1]>wz){}}
  x.fillStyle=css('--water');x.globalAlpha=.4;x.beginPath();x.moveTo(X(x0),Z(wz));var started=false;pts.forEach(function(p){if(p[0]>wEnd)return;var zz=Math.min(wz,p[1]);x.lineTo(X(p[0]),Z(zz));});x.lineTo(X(wEnd),Z(wz));x.closePath();x.fill();x.globalAlpha=1;
  x.strokeStyle=css('--acc');x.lineWidth=1;x.setLineDash([4,3]);x.beginPath();x.moveTo(X(x0),Z(wz));x.lineTo(X(wEnd),Z(wz));x.stroke();x.setLineDash([]);
  x.strokeStyle='#8d6e63';x.fillStyle='rgba(141,110,99,.25)';x.lineWidth=2;x.beginPath();pts.forEach(function(p,i){i?x.lineTo(X(p[0]),Z(p[1])):x.moveTo(X(p[0]),Z(p[1]));});x.stroke();
  x.strokeStyle='#1565c0';x.lineWidth=1.6;x.setLineDash([5,3]);x.beginPath();var pen=false;p23.forEach(function(p){if(isNaN(p[1])){pen=false;return;}pen?x.lineTo(X(p[0]),Z(p[1])):x.moveTo(X(p[0]),Z(p[1]));pen=true;});x.stroke();x.setLineDash([]);
  var dd=[],dm=[],dmax=null;tr.forEach(function(p,i){var q=p23[i];if(isNaN(p[1])||!q||isNaN(q[1]))return;var d=p[1]-q[1];dd.push(d);if(Math.abs(p[0])>6)dm.push(d);if(!dmax||Math.abs(d)>Math.abs(dmax[1]))dmax=[p[0],d];});
  hline(x,L,W-L-R,Z,LV.dinh,'Đỉnh đập '+sgn(LV.dinh),'--mute');
  V.qt.forEach(function(q){if(!/Giếng/.test(q.loai))return;var pr=projAxis(q.p[0],q.p[1]);if(Math.abs(pr.k-k)<12){var zz=demZ(q.p[0],q.p[1]);x.strokeStyle='#6a1b9a';x.lineWidth=3;x.beginPath();x.moveTo(X(pr.o),Z(zz));x.lineTo(X(pr.o),Z(zz-12));x.stroke();x.fillStyle='#6a1b9a';x.fillText(q.ma,X(pr.o)+3,Z(zz)-3);}});
  x.fillStyle=css('--acc');x.fillText('mực nước '+sgn(wz),X(x0)+4,Z(wz)-4);
  x.fillStyle=css('--mute');x.fillText('khoảng cách tới tim đập (m), thượng lưu bên trái · tỉ lệ đứng/ngang '+vn(f1(sz/sx))+' : 1',L,H-0);
  var med=function(a){var b=a.slice().sort(function(p,q){return p-q;});return b.length?b[b.length>>1]:NaN;},near=dm.filter(function(d){return Math.abs(d)<=0.3;}).length,
    cmp=dd.length?' Chênh 2026 − 2023 trên '+vn(f1(dd.length*1.5))+' m có cả hai: trung vị <b>'+sgn(med(dd))+' m</b>, '+Math.round(near/Math.max(1,dm.length)*100)+' % điểm nằm trong ±0,3 m; lệch lớn nhất '+sgn(dmax[1])+' m tại '+(dmax[0]<0?'thượng lưu ':'hạ lưu ')+vn(f1(Math.abs(dmax[0])))+' m.':' Đám mây điểm 2023 không phủ mặt cắt này.';
  $('secNote').innerHTML='<span style="display:inline-flex;gap:14px;margin-right:10px"><span><span style="color:#8d6e63;font-weight:700">━━</span> 2026 · UAV</span><span><span style="color:#1565c0;font-weight:700">╍╍</span> 2023 · bóc địa hình</span></span>Lý trình <b>K0+'+vn(f1(k))+'</b>. 2026: bề mặt UAV ('+(T3.p5&&!T3.p5.visible?'DEM 31/10 trên toàn tuyến, vì đang tắt lớp DEM 50 m':'DEM 50 m đã hiệu chỉnh theo DEM 31/10 trong thân đập, DEM 31/10 ngoài phạm vi')+'). 2023: đám mây điểm bóc địa hình đã lọc mặt đất, lưới 2 m. Cả hai +0,7 m về hệ cao độ thuyết minh và dựng độc lập với nhau.'+cmp+' Cách đọc: UAV 2026 là mặt trên cùng (gồm cây, nhà, mặt nước lúc bay) còn 2023 là mặt đất, nên chỗ 2026 cao hơn nhiều mét thường là cây hoặc công trình, không phải đất đắp thêm; thượng lưu dưới ≈ +41 m thì 2023 không có điểm (hồ đầy khi đo). Trên mái cỏ, chênh trong ±0,3 m là sai số chung của hai bộ dữ liệu. Bấm lên đập trong cảnh 3D để đổi lý trình. Giếng quan trắc trong ±12 m vẽ màu tím (chiều sâu minh họa 12 m). Đường bão hòa: '+chip('Chưa có')+' (chưa có số đọc).';}
$('mt').innerHTML='<tr><th>Mã</th><th>Nội dung</th><th>Mâu thuẫn</th><th>Xử lý</th><th>Trạng thái</th></tr>'+C.MT.map(function(m){return '<tr><td>'+m[0]+'</td><td>'+esc(m[1])+'</td><td class="note">'+esc(m[2])+'</td><td class="note">'+esc(m[3])+'</td><td><span class="chip '+(m[4]==='Mở'?'warn':m[4]==='Một phần'?'illu':'ok')+'">'+esc(m[4])+'</span></td></tr>';}).join('');

/* ---------- Cổng hạ du, Dữ liệu ---------- */
$('hdtitle').textContent=C.ten;$('hdrain').textContent=vn(f1(FC.p.slice(iNow,iNow+24).reduce(function(a,b){return a+b;},0)))+' mm';$('hdsrc').textContent='('+FC.src+', cập nhật '+fmtT(fcNow)+')';
$('hdmn').textContent=sgn(Zlast)+' m';$('hdmnd').textContent='(đo ngày '+dmy(MNL[0])+'; số liệu chưa trực tuyến)';
function dataTab(){
  $('tp').innerHTML='<tr><th>Thành phần</th><th>Có gì</th><th>Mức tin cậy</th><th>Thiếu / vướng</th></tr>'+C.TP.map(function(r){return '<tr>'+r.map(function(c,i){return i?'<td class="note">'+esc(c)+'</td>':'<td>'+esc(c)+'</td>';}).join('')+'</tr>';}).join('');
  $('thieu').innerHTML='Còn thiếu: '+C.thieu.map(esc).join('; ')+'.';
  $('dt').innerHTML='<tr><th>Đặc trưng</th><th>Giá trị</th><th>Nhãn</th><th>Nguồn</th></tr>'+C.dac_trung.map(function(d){return '<tr><td>'+esc(d.k)+'</td><td class="n">'+(d.v==null?'—':vn(d.v)+' '+esc(d.dv))+'</td><td>'+chip(d.nhan)+'</td><td class="note">'+esc(d.nguon)+(d.ghi?'. '+esc(d.ghi):'')+'</td></tr>';}).join('');
  $('ts').innerHTML='<tr><th>Hạng mục</th><th>Thông số</th><th>Giá trị</th><th>Nguồn / mâu thuẫn</th></tr>'+V.ts.map(function(r){return '<tr><td>'+esc(r[0])+'</td><td>'+esc(r[1])+'</td><td class="n">'+esc(vn(r[2]))+' '+esc(r[3])+'</td><td class="note">'+esc(r[4])+(r[5]?'. <b>'+esc(r[5])+'</b>':'')+'</td></tr>';}).join('');
  $('kt').innerHTML='<tr><th>Tần suất</th><th>Thiết kế Zmax / Q</th><th>Tính lại, Z–F–V 2013</th><th>Z–F–V đo 2023</th></tr>'+V.kiemtra.map(function(r){return '<tr><td>'+esc(r[0])+'</td><td class="n">'+vn(r[1])+' / '+vn(r[2])+'</td><td class="n">'+vn(r[3])+' / '+vn(r[4])+'</td><td class="n">'+vn(r[5])+' / '+vn(r[6])+'</td></tr>';}).join('');
  var I=C.inv,hd=I[0],fp=$('fpr').value;
  $('inv').innerHTML='<tr>'+[0,2,5,6,7].map(function(i){return '<th>'+esc(hd[i])+'</th>';}).join('')+'</tr>'+I.slice(1).filter(function(r){return !fp||r[5]===fp;}).map(function(r){var st=r[6],cl=/^Đã có|Lấy nguồn|Không cần/.test(st)?'real':/^Chưa/.test(st)?'none':'illu';
    return '<tr><td class="n">'+esc(r[0])+'</td><td>'+esc(r[2])+'<div class="note">'+esc(r[1])+'</div></td><td><span class="chip '+(r[5]==='A'?'bad':r[5]==='B'?'warn':'')+'">'+esc(r[5])+'</span></td><td><span class="chip '+cl+'">'+esc(st)+'</span></td><td class="note">'+esc(r[7])+'</td></tr>';}).join('');
  $('mat').innerHTML='<tr><th>Mức</th><th>Hiện trạng</th></tr>'+[['1 Phản chiếu','Có: địa hình UAV 2026 (DEM 50 m thân đập), mô hình Revit đầu mối, tim đập và tràn định vị theo DEM 50 m'],['2 Giám sát','Một phần: mực nước đo 1990–2025 (nhập tay); vị trí 10 giếng quan trắc; chưa có số đọc trực tuyến'],['3 Mô phỏng','Có: Z–F–V 2023, tràn B=40 m, lũ thiết kế; tái lập thiết kế sai 0,01 m'],['4 Liên kết','Chưa'],['5 Tự chủ','Không hướng tới']].map(function(m){return '<tr><td>'+m[0]+'</td><td class="note">'+m[1]+'</td></tr>';}).join('');}
$('fpr').onchange=dataTab;

/* ---------- điều hướng ---------- */
function show(v){if(v==='antoan'&&typeof BM==='object'&&T3.ct&&$('spin').checked)setTimeout(spinLoop,50);document.querySelectorAll('nav.tabs button[data-v]').forEach(function(b){b.setAttribute('aria-selected',String(b.dataset.v===v||(b.dataset.g==='ct'&&v==='webgis')));});
  document.querySelectorAll('.view').forEach(function(s){s.classList.toggle('on',s.id==='v-'+v);});var ct=v==='antoan'||v==='webgis';if(ct)window._ctLast=v;$('pgT').textContent=ct?'Công trình':v==='dulieu'?'Dữ liệu & độ tin cậy':'Điều hành';$('ctSeg').hidden=!ct;document.querySelectorAll('#ctSeg button').forEach(function(b){b.classList.toggle('on',b.dataset.c===v);});$('wbar').hidden=v!=='antoan';
  if(v==='webgis'){initMap();setTimeout(function(){map.invalidateSize();},50);}
  if(v==='antoan'){init3D();setTimeout(function(){resize3D();drawSec();},50);}
  if(v==='dieuhanh'){drawZ();drawEra();drawMN();}
  try{history.replaceState(null,'','#'+v);}catch(e){}}
document.querySelectorAll('nav.tabs button[data-v]').forEach(function(b){b.onclick=function(){show(b.dataset.g==='ct'?(window._ctLast||'antoan'):b.dataset.g==='dh'?'mucnuoc':b.dataset.v);};});
$('theme').onclick=function(){var r=document.documentElement;r.setAttribute('data-theme',r.getAttribute('data-theme')==='dark'?'light':'dark');drawZ();drawEra();drawMN();drawSec();};
window.addEventListener('resize',function(){drawZ();drawEra();drawMN();drawSec();});
$('foot').innerHTML=esc(C.name)+' (Digital Twin) v'+esc(C.ver)+' · Nguồn: hồ sơ TKBVTC sửa chữa nâng cấp (Báo cáo chính, BC Thủy văn – TNN 2014), BC bồi lắng 2024, BC EPP, bản vẽ DWG (đã chuyển DXF), sổ mực nước 1990–2025, DEM UAV 31/10/2026, mô hình Revit; '+esc(FC.src)+'; '+esc(C.era.src)+'; ảnh nền © Esri. Nhãn '+chip('Thật')+' '+chip('Mô phỏng')+' '+chip('Minh họa')+' '+chip('Chưa có')+'. Không dùng cho vận hành.';
$('src').value=S.src;syncUI();dataTab();update();drawEra();drawMN();cbn();
/* ===================== Mô hình BIM: Revit tổng thể + mặt cắt chi tiết (cắt trực tiếp từ lưới tam giác Revit) ===================== */
var BM={tab:'tong',cache:{},mvis:{}};
var GNM={dap:'Đập đất',cong:'Cống + tháp van',tran:'Tràn xả lũ',nql:'Nhà quản lý'};
function matOrd(m){var o=[/Dat dap/,/Tang loc/,/Cát/,/Dăm/,/Đá/,/Cỏ/];for(var i=0;i<o.length;i++)if(o[i].test(m))return i;return 10;}
function rgbOf(m,a){return 'rgba('+m.c[0]+','+m.c[1]+','+m.c[2]+','+(a==null?1:a)+')';}
function matKey(m){return m?m.g+'|'+m.m:'';}
/* cắt toàn bộ tam giác Revit bằng mặt phẳng đứng (điểm px,py; pháp tuyến ngang nx,ny); trả đoạn thẳng trong hệ (s dọc tx,ty + s0 ; z) */
function slicePlane(px,py,nx,ny,tx,ty,s0,gf){var out=[];
  (T3.rvd||[]).forEach(function(r){if(gf&&!gf[r.m.g])return;if(gf&&gf.noK&&/^Kenh HL|kênh đoạn 3/.test(r.m.m))return;if(BM.mvis[matKey(r.m)]===false)return;var b=r.bb,c1=(b[0]-px)*nx+(b[1]-py)*ny,c2=(b[2]-px)*nx+(b[1]-py)*ny,c3=(b[0]-px)*nx+(b[3]-py)*ny,c4=(b[2]-px)*nx+(b[3]-py)*ny;
    if((c1>0&&c2>0&&c3>0&&c4>0)||(c1<0&&c2<0&&c3<0&&c4<0))return;var p=r.p,sg=[],pt=[];
    var ed=function(a,b,d1,d2){if((d1>=0)===(d2>=0))return;var A=a,B=b,D1=d1,D2=d2;if(p[a]>p[b]||(p[a]===p[b]&&(p[a+1]>p[b+1]||(p[a+1]===p[b+1]&&p[a+2]>p[b+2])))){A=b;B=a;D1=d2;D2=d1;}
      var t=D1/(D1-D2),x=p[A]+(p[B]-p[A])*t,y=p[A+1]+(p[B+1]-p[A+1])*t;pt.push((x-px)*tx+(y-py)*ty+s0,p[A+2]+(p[B+2]-p[A+2])*t);};
    for(var i=0;i<p.length;i+=9){var da=(p[i]-px)*nx+(p[i+1]-py)*ny,db=(p[i+3]-px)*nx+(p[i+4]-py)*ny,dc=(p[i+6]-px)*nx+(p[i+7]-py)*ny;
      if((da>=0&&db>=0&&dc>=0)||(da<0&&db<0&&dc<0))continue;pt.length=0;ed(i,i+3,da,db);ed(i+3,i+6,db,dc);ed(i+6,i,dc,da);if(pt.length===4)sg.push(pt[0],pt[1],pt[2],pt[3]);}
    if(sg.length)out.push({m:r.m,s:sg});});
  return out;}
/* nối đoạn thành vòng kín */
function loopsOf(sg){var key=function(s,z){return Math.round(s*200)+','+Math.round(z*200);},adj={},n=sg.length/4,used=new Uint8Array(n),L=[],i,j;
  for(i=0;i<n;i++){var k1=key(sg[4*i],sg[4*i+1]),k2=key(sg[4*i+2],sg[4*i+3]);(adj[k1]=adj[k1]||[]).push(i);(adj[k2]=adj[k2]||[]).push(i);}
  for(i=0;i<n;i++){if(used[i])continue;used[i]=1;var path=[sg[4*i],sg[4*i+1],sg[4*i+2],sg[4*i+3]],st=key(sg[4*i],sg[4*i+1]),cur=key(sg[4*i+2],sg[4*i+3]);
    for(var g=0;g<n&&cur!==st;g++){var a=adj[cur]||[],nx=-1;for(j=0;j<a.length;j++)if(!used[a[j]]){nx=a[j];break;}if(nx<0)break;used[nx]=1;
      var ka=key(sg[4*nx],sg[4*nx+1]);if(ka===cur){path.push(sg[4*nx+2],sg[4*nx+3]);cur=key(sg[4*nx+2],sg[4*nx+3]);}else{path.push(sg[4*nx],sg[4*nx+1]);cur=ka;}}
    L.push(path);}return L;}
/* đường bao trên / các khoảng đặc tại một s */
function zAt(res,s,gf){var zs=[];res.forEach(function(r){if(gf&&!gf[r.m.g])return;var g=r.s;for(var i=0;i<g.length;i+=4){var a=g[i],b=g[i+2];if((a-s)*(b-s)<=0&&a!==b){zs.push(g[i+1]+(g[i+3]-g[i+1])*(s-a)/(b-a));}}});return zs.sort(function(p,q){return p-q;});}
/* các khoảng đặc tại s: theo từng khối vật liệu (cặp vào/ra), rồi hợp lại */
function zInt(res,s,gf){var I=[];res.forEach(function(r){if(gf&&!gf[r.m.g])return;var g=r.s,zs=[];for(var i=0;i<g.length;i+=4){var a=g[i],b=g[i+2];if((a-s)*(b-s)<=0&&a!==b)zs.push(g[i+1]+(g[i+3]-g[i+1])*(s-a)/(b-a));}
    zs.sort(function(p,q){return p-q;});for(var j=0;j+1<zs.length;j+=2)I.push([zs[j],zs[j+1]]);});I.sort(function(p,q){return p[0]-q[0];});var M=[];I.forEach(function(v){if(M.length&&v[0]<=M[M.length-1][1]+0.03)M[M.length-1][1]=Math.max(M[M.length-1][1],v[1]);else M.push(v.slice());});return M;}
function envTop(res,s,gf){var M=zInt(res,s,gf);return M.length?M[M.length-1][1]:NaN;}
function wetAt(x,y){var c=Math.round((x-DEM.x0)/DX),r=Math.round((DEM.y0-y)/DX);return c>=0&&r>=0&&c<NX&&r<NY&&Wf[r*NX+c]===1;}
function uavAt(x,y){return wetAt(x,y)?NaN:demZ(x,y);}
/* khung biểu đồ */
function frame(cv,x0,x1,z0,z1,lab){var o=setup(cv),x=o.x,W=o.w,H=o.h;x.clearRect(0,0,W,H);var L=40,R=10,T=16,B=18,sx=(W-L-R)/(x1-x0),sz=(H-T-B)/(z1-z0);
  var X=function(v){return L+(v-x0)*sx;},Z=function(v){return H-B-(v-z0)*sz;};x.font='10px system-ui';
  var st=z1-z0>40?10:z1-z0>16?5:2;for(var z=Math.ceil(z0/st)*st;z<=z1;z+=st){x.strokeStyle=css('--line');x.lineWidth=1;x.beginPath();x.moveTo(L,Z(z));x.lineTo(W-R,Z(z));x.stroke();x.fillStyle=css('--mute');x.fillText(z,6,Z(z)+3);}
  var sxs=x1-x0>600?100:x1-x0>250?50:x1-x0>100?20:10;for(var s=Math.ceil(x0/sxs)*sxs;s<=x1;s+=sxs){x.fillStyle=css('--mute');x.fillText(s,X(s)-8,H-B+12);}
  return {x:x,X:X,Z:Z,W:W,H:H,L:L,R:R,T:T,B:B,sx:sx,sz:sz};}
/* tô mặt cắt theo cột điểm ảnh: mỗi cột đếm số lần cắt qua biên từng khối (chẵn/lẻ) -> không cần nối vòng, chịu được mô hình ghép nhiều khối */
function fillRes(F,res){var x=F.x,c0=Math.floor(F.L),c1=Math.ceil(F.W-F.R),nc=c1-c0+1;res.slice().sort(function(a,b){return matOrd(a.m.m)-matOrd(b.m.m);}).forEach(function(r){var g=r.s,bk=[];for(var i=0;i<nc;i++)bk.push(null);
    for(var i=0;i<g.length;i+=4){var xa=F.X(g[i]),xb=F.X(g[i+2]);if(xa===xb)continue;var lo=Math.max(c0,Math.ceil(Math.min(xa,xb)-0.5)),hi=Math.min(c1,Math.floor(Math.max(xa,xb)-0.5));for(var c=lo;c<=hi;c++){var k=c-c0;(bk[k]=bk[k]||[]).push(i);}}
    x.fillStyle=rgbOf(r.m,r.m.t>0?0.45:1);
    for(var k=0;k<nc;k++){var L=bk[k];if(!L||L.length<2)continue;var px=c0+k+0.5,zs=[];for(var j=0;j<L.length;j++){var i2=L[j],xa=F.X(g[i2]),xb=F.X(g[i2+2]),t=(px-xa)/(xb-xa);zs.push(F.Z(g[i2+1]+(g[i2+3]-g[i2+1])*t));}
      zs.sort(function(p,q){return p-q;});for(var j=0;j+1<zs.length;j+=2)x.fillRect(c0+k,zs[j],1.02,zs[j+1]-zs[j]+0.3);}
    x.strokeStyle='rgba(20,20,20,.5)';x.lineWidth=.6;x.beginPath();for(var i=0;i<g.length;i+=4){x.moveTo(F.X(g[i]),F.Z(g[i+1]));x.lineTo(F.X(g[i+2]),F.Z(g[i+3]));}x.stroke();});}
function legendOf(res){var seen={},h=[];res.slice().sort(function(a,b){return matOrd(a.m.m)-matOrd(b.m.m);}).forEach(function(r){var k=matKey(r.m);if(seen[k])return;seen[k]=1;
  h.push('<span style="display:inline-flex;align-items:center;gap:4px;margin:0 10px 2px 0"><i style="width:12px;height:10px;display:inline-block;border:1px solid #555;background:'+rgbOf(r.m)+'"></i>'+esc(r.m.m)+'</span>');});return h.join('');}
function poly(F,pts,col,w,dash){var x=F.x;x.strokeStyle=col;x.lineWidth=w;x.setLineDash(dash||[]);x.beginPath();var pen=false;pts.forEach(function(p){if(isNaN(p[1])){pen=false;return;}pen?x.lineTo(F.X(p[0]),F.Z(p[1])):x.moveTo(F.X(p[0]),F.Z(p[1]));pen=true;});x.stroke();x.setLineDash([]);}
function lvl(F,z,t,col){var x=F.x;x.strokeStyle=col;x.setLineDash([5,4]);x.lineWidth=1;x.beginPath();x.moveTo(F.L,F.Z(z));x.lineTo(F.W-F.R,F.Z(z));x.stroke();x.setLineDash([]);x.fillStyle=col;x.font='10px system-ui';x.fillText(t,F.W-F.R-x.measureText(t).width-4,F.Z(z)-3);}
function tbl(rows,head){return '<table class="t"><tr>'+head.map(function(h){return '<th>'+h+'</th>';}).join('')+'</tr>'+rows.map(function(r){return '<tr>'+r.map(function(c,i){return i?'<td class="num">'+c+'</td>':'<td>'+c+'</td>';}).join('')+'</tr>';}).join('')+'</table>';}
var fz=function(v){return isFinite(v)?sgn(v):'–';},fm=function(v){return isFinite(v)?vn(f1(v)):'–';};
function rvReady(){if(T3.rvd&&T3.rvd.length)return true;$('secNote').textContent='Đang tải mô hình…';return false;}


/* bảng thông số thiết kế lấy từ báo cáo (Báo cáo chính TKBVTC sửa chữa nâng cấp, Bảng 1.1) */
function tsTable(gs,extra){var fv=function(v){return /^-?[0-9]+(\.[0-9]+)?$/.test(String(v))?vn(String(v)):esc(String(v));},h='<table class="t"><tr><th>Thông số thiết kế</th><th>Giá trị</th></tr>';
  (extra||[]).forEach(function(r){h+='<tr><td>'+r[0]+'</td><td class="num">'+r[1]+'</td></tr>';});
  gs.forEach(function(g){if(gs.length>1)h+='<tr><td colspan="2" style="font-weight:700;background:var(--chip)">'+g+'</td></tr>';
    V.ts.filter(function(r){return r[0]===g;}).forEach(function(r){h+='<tr title="'+esc(r[4])+'"><td>'+esc(r[1])+'</td><td class="num">'+fv(r[2])+(r[3]?' '+esc(r[3]):'')+'</td></tr>';});});
  return h+'</table><p class="note">Nguồn: Báo cáo chính TKBVTC sửa chữa nâng cấp, Bảng 1.1 (rê chuột lên dòng để xem nguồn).</p>';}
/* ---- 0. tổng thể công trình: mặt bằng nhìn từ trên (Bắc sang phải, hạ lưu ở dưới) ---- */
function bimTong(){var cv=$('chSec');if(!rvReady())return;var o=setup(cv),x=o.x,W=o.w,H=o.h;x.clearRect(0,0,W,H);
  var bb=[1e9,1e9,-1e9,-1e9];T3.rvd.forEach(function(r){if(BM.mvis[matKey(r.m)]===false)return;bb[0]=Math.min(bb[0],r.bb[0]);bb[1]=Math.min(bb[1],r.bb[1]);bb[2]=Math.max(bb[2],r.bb[2]);bb[3]=Math.max(bb[3],r.bb[3]);});
  var pad=14,sc=Math.min((W-2*pad)/(bb[3]-bb[1]+40),(H-2*pad)/(bb[2]-bb[0]+40)),cx=(bb[1]+bb[3])/2,cy=(bb[0]+bb[2])/2,PX=function(X,Y){return W/2+(Y-cx)*sc;},PY=function(X,Y){return H/2+(X-cy)*sc;};
  BM.planF={sc:sc,cx:cx,cy:cy,W:W,H:H};
  var key=W+'x'+H+'|'+JSON.stringify(BM.mvis);if(BM.planKey!==key){var L=[];T3.rvd.forEach(function(r){if(BM.mvis[matKey(r.m)]===false)return;var p=r.p;for(var i=0;i<p.length;i+=9){var ux=p[i+3]-p[i],uy=p[i+4]-p[i+1],uz=p[i+5]-p[i+2],vx=p[i+6]-p[i],vy=p[i+7]-p[i+1],vz=p[i+8]-p[i+2],nz=ux*vy-uy*vx,nn=Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,nz);
        if(nn<1e-9||Math.abs(nz)/nn<0.2)continue;L.push([(p[i+2]+p[i+5]+p[i+8])/3,r,i,Math.abs(nz)/nn]);}});L.sort(function(a,b){return a[0]-b[0];});
    var oc=document.createElement('canvas'),d=window.devicePixelRatio||1;oc.width=W*d;oc.height=H*d;var y=oc.getContext('2d');y.setTransform(d,0,0,d,0,0);
    L.forEach(function(q){var p=q[1].p,i=q[2],c=q[1].m.c,k=0.72+0.28*q[3];y.fillStyle='rgb('+Math.round(c[0]*k)+','+Math.round(c[1]*k)+','+Math.round(c[2]*k)+')';y.beginPath();y.moveTo(PX(p[i],p[i+1]),PY(p[i],p[i+1]));y.lineTo(PX(p[i+3],p[i+4]),PY(p[i+3],p[i+4]));y.lineTo(PX(p[i+6],p[i+7]),PY(p[i+6],p[i+7]));y.closePath();y.fill();y.strokeStyle=y.fillStyle;y.lineWidth=.3;y.stroke();});
    BM.planImg=oc;BM.planKey=key;}
  x.drawImage(BM.planImg,0,0,W,H);
  /* tim tuyến, cọc, mặt cắt đang chọn, trục tràn, trục cống */
  var A=V.axis;x.strokeStyle='#d4a017';x.lineWidth=1.2;x.setLineDash([6,4]);x.beginPath();A.forEach(function(a,i){i?x.lineTo(PX(a[0],a[1]),PY(a[0],a[1])):x.moveTo(PX(a[0],a[1]),PY(a[0],a[1]));});x.stroke();x.setLineDash([]);
  x.font='9px system-ui';x.fillStyle=css('--ink');A.forEach(function(a){if(!a[3])return;x.fillText(a[3],PX(a[0],a[1])-6,PY(a[0],a[1])-6);});
  var a=axisAt(T3.secK);x.strokeStyle='#e53935';x.lineWidth=2;x.beginPath();x.moveTo(PX(a.x-a.nx*120,a.y-a.ny*120),PY(a.x-a.nx*120,a.y-a.ny*120));x.lineTo(PX(a.x+a.nx*120,a.y+a.ny*120),PY(a.x+a.nx*120,a.y+a.ny*120));x.stroke();
  x.fillStyle='#e53935';x.font='bold 10px system-ui';x.fillText('K0+'+vn(f1(T3.secK)),PX(a.x-a.nx*120,a.y-a.ny*120)+4,PY(a.x-a.nx*120,a.y-a.ny*120)+12);
  var lab=function(t,X,Y){x.font='bold 11px system-ui';var w=x.measureText(t).width;x.fillStyle='rgba(20,32,28,.8)';x.fillRect(PX(X,Y)-w/2-5,PY(X,Y)-9,w+10,17);x.fillStyle='#fff';x.fillText(t,PX(X,Y)-w/2,PY(X,Y)+4);};
  var gb={};T3.rvd.forEach(function(r){var g=gb[r.m.g]=gb[r.m.g]||[1e9,1e9,-1e9,-1e9];g[0]=Math.min(g[0],r.bb[0]);g[1]=Math.min(g[1],r.bb[1]);g[2]=Math.max(g[2],r.bb[2]);g[3]=Math.max(g[3],r.bb[3]);});
  var am=axisAt((A[0][2]+A[A.length-1][2])/2);lab('Đập đất',am.x+60,am.y);var ca=V.revit.cong_ax;lab('Cống + tháp van',(ca[0][0]+ca[1][0])/2-20,(ca[0][1]+ca[1][1])/2+25);lab('Tràn xả lũ',(V.tran.p0[0]+V.tran.p1[0])/2,(V.tran.p0[1]+V.tran.p1[1])/2+28);
  lab('Lòng hồ',am.x-150,am.y);
  x.fillStyle=css('--mute');x.font='10px system-ui';x.fillText('Bắc →',W-44,H-6);var sb=100*sc;x.fillRect(10,H-10,sb,2);x.fillText('100 m',10+sb+4,H-6);
  BM.tbl=tsTable(['Đập đất','Tràn xả lũ','Cống lấy nước']);
  $('secLeg').innerHTML='';$('secNote').innerHTML='';}

/* ---- 1. mặt cắt ngang đập ---- */
function bimNgang(){var cv=$('chSec');if(!rvReady())return;var K=T3.secK,a=axisAt(K),res=slicePlane(a.x,a.y,-a.ny,a.nx,a.nx,a.ny,0);BM.last={res:res,a:a,kind:'ngang'};
  var all=[];res.forEach(function(r){for(var i=0;i<r.s.length;i+=2)all.push(r.s[i],r.s[i+1]);});var smin=-60,smax=60,zmn=LV.tcs,zmx=LV.tcs;
  for(var i=0;i<all.length;i+=2){smin=Math.min(smin,all[i]);smax=Math.max(smax,all[i]);zmn=Math.min(zmn,all[i+1]);zmx=Math.max(zmx,all[i+1]);}
  smin=Math.max(-400,smin-6);smax=Math.min(400,smax+6);var H7=C.HK7,hk=projAxis(V.hk7.p[0],V.hk7.p[1]),showHK=Math.abs(hk.k-K)<60;if(showHK)zmn=Math.min(zmn,H7.z-H7.lop[H7.lop.length-1][1]);
  var F=frame(cv,smin,smax,Math.floor(zmn-1),Math.ceil(zmx+1.5),'khoảng cách tới tim đập (m), thượng lưu bên trái'),x=F.x,wz=S.wz||LV.MNDBT,dap={dap:1,cong:1,tran:1};
  var we=smin;for(var s2=-0.5;s2>smin;s2-=0.5){var e=envTop(res,s2);if(!isFinite(e)){var e2=uavAt(a.x+a.nx*s2,a.y+a.ny*s2);if(isFinite(e2)&&e2<wz){we=s2;break;}continue;}if(e<wz){we=s2;break;}}
  x.fillStyle=css('--water');x.globalAlpha=.35;x.fillRect(F.X(smin),F.Z(wz),F.X(we)-F.X(smin),F.Z(Math.floor(zmn-1))-F.Z(wz));x.globalAlpha=1;
  fillRes(F,res);
  x.strokeStyle=css('--acc');x.setLineDash([4,3]);x.beginPath();x.moveTo(F.X(smin),F.Z(wz));x.lineTo(F.X(we),F.Z(wz));x.stroke();x.setLineDash([]);x.fillStyle=css('--acc');x.font='10px system-ui';x.fillText('MN hồ '+sgn(wz),F.X(smin)+4,F.Z(wz)-4);
  lvl(F,LV.tcs,'Tường chắn sóng TK '+sgn(LV.tcs),css('--mute'));lvl(F,LV.dinh,'Đỉnh đập TK '+sgn(LV.dinh),css('--mute'));
  V.qt.forEach(function(q){var pr=projAxis(q.p[0],q.p[1]);if(Math.abs(pr.k-K)<15&&pr.o>smin&&pr.o<smax){var zz=demZ(q.p[0],q.p[1]);x.strokeStyle='#6a1b9a';x.lineWidth=3;x.beginPath();x.moveTo(F.X(pr.o),F.Z(zz));x.lineTo(F.X(pr.o),F.Z(zz-8));x.stroke();x.fillStyle='#6a1b9a';x.fillText(q.ma,F.X(pr.o)+4,F.Z(zz)-4);}});
  if(showHK){var cols=['#9e9e9e','#c8a46e','#b5714a','#7d6b8a'],hx=F.X(hk.o);H7.lop.forEach(function(l,i){x.fillStyle=cols[i%4];x.fillRect(hx-4,F.Z(H7.z-l[0]),8,F.Z(H7.z-l[1])-F.Z(H7.z-l[0]));});x.strokeStyle='#222';x.lineWidth=.6;x.strokeRect(hx-4,F.Z(H7.z),8,F.Z(H7.z-H7.lop[H7.lop.length-1][1])-F.Z(H7.z));
    x.strokeStyle=css('--water');x.lineWidth=2;x.beginPath();x.moveTo(hx-9,F.Z(H7.z-H7.mnn));x.lineTo(hx+9,F.Z(H7.z-H7.mnn));x.stroke();x.fillStyle=css('--ink');x.fillText('HK7 (cách '+vn(f1(Math.abs(hk.k-K)))+' m)',hx+7,F.Z(H7.z)-4);}
  /* số đo từ mặt cắt Revit */
  var top=function(s){return envTop(res,s,{dap:1});},road=top(0),wall=-1e9,ws=0;for(var s3=-8;s3<=8;s3+=0.25){var t=top(s3);if(t>wall){wall=t;ws=s3;}}
  var sL=NaN,sR=NaN;for(var s4=smin;s4<0;s4+=0.5)if(isFinite(top(s4))){sL=s4;break;}for(var s5=smax;s5>0;s5-=0.5)if(isFinite(top(s5))){sR=s5;break;}
  var slope=function(s1,s2){var P=[];for(var s=Math.min(s1,s2);s<=Math.max(s1,s2);s+=0.5){var t=top(s);if(isFinite(t))P.push([s,t]);}var zl=Math.min.apply(null,P.map(function(p){return p[1];})),zh=Math.max.apply(null,P.map(function(p){return p[1];}));
    P=P.filter(function(p){return p[1]>zl+1&&p[1]<zh-1;});if(P.length<4)return NaN;var n=P.length,ms=0,mz=0;P.forEach(function(p){ms+=p[0];mz+=p[1];});ms/=n;mz/=n;var sxz=0,szz=0;P.forEach(function(p){sxz+=(p[0]-ms)*(p[1]-mz);szz+=(p[1]-mz)*(p[1]-mz);});return Math.abs(sxz/szz);};
  var mTL=isFinite(sL)?slope(sL,-4):NaN,mHL=isFinite(sR)?slope(4,sR):NaN;
  BM.tbl=tsTable(['Đập đất'],[['Lý trình đang xem','K0+'+vn(f1(K))]]);
  $('secLeg').innerHTML='';$('secNote').innerHTML='';}

/* ---- 2. mặt cắt dọc tim đập ---- */
function bimDoc(){var cv=$('chSec');if(!rvReady())return;var A=V.axis,key='doc|'+JSON.stringify(BM.mvis),R=BM.cache[key];
  if(!R){R=[];for(var i=1;i<A.length;i++){var dx=A[i][0]-A[i-1][0],dy=A[i][1]-A[i-1][1],Ln=Math.hypot(dx,dy);R.push({k0:A[i-1][2],k1:A[i][2],res:slicePlane(A[i-1][0],A[i-1][1],dy/Ln,-dx/Ln,dx/Ln,dy/Ln,A[i-1][2])});}BM.cache={};BM.cache[key]=R;}
  var k0=A[0][2],k1=A[A.length-1][2],zmn=LV.tcs,zmx=LV.tcs+1;R.forEach(function(q){q.res.forEach(function(r){for(var i=0;i<r.s.length;i+=2)if(r.s[i]>=q.k0&&r.s[i]<=q.k1){zmn=Math.min(zmn,r.s[i+1]);zmx=Math.max(zmx,r.s[i+1]);}});});
  var F=frame(cv,k0-5,k1+5,Math.floor(zmn-1),Math.ceil(zmx+2),'lý trình dọc tim đập (m)'),x=F.x,wz=S.wz||LV.MNDBT,allR=[];
  R.forEach(function(q){x.save();x.beginPath();x.rect(F.X(q.k0),0,F.X(q.k1)-F.X(q.k0)+0.5,F.H);x.clip();fillRes(F,q.res);x.restore();q.res.forEach(function(r){for(var i=0;i<r.s.length;i+=2)if(r.s[i]>=q.k0&&r.s[i]<=q.k1){allR.push(r);break;}});});
x.strokeStyle=css('--acc');x.setLineDash([4,3]);x.beginPath();x.moveTo(F.L,F.Z(wz));x.lineTo(F.W-F.R,F.Z(wz));x.stroke();x.setLineDash([]);x.fillStyle=css('--acc');x.fillText('MN hồ '+sgn(wz)+' (phía trước mặt cắt)',F.L+4,F.Z(wz)-4);
  lvl(F,LV.dinh,'Đỉnh đập TK '+sgn(LV.dinh),css('--mute'));
  A.forEach(function(a){if(!a[3])return;x.strokeStyle='#d4a017';x.lineWidth=1;x.beginPath();x.moveTo(F.X(a[2]),F.T);x.lineTo(F.X(a[2]),F.T+7);x.stroke();x.save();x.translate(F.X(a[2])+3,F.T+9);x.rotate(-Math.PI/2);x.fillStyle=css('--mute');x.font='9px system-ui';x.textAlign='right';x.fillText(a[3],0,0);x.restore();});
  var ca=V.revit.cong_ax,ck=projAxis((ca[0][0]+ca[1][0])/2,(ca[0][1]+ca[1][1])/2).k;x.strokeStyle='#b71c1c';x.setLineDash([3,3]);x.beginPath();x.moveTo(F.X(ck),F.T);x.lineTo(F.X(ck),F.H-F.B);x.stroke();x.setLineDash([]);x.fillStyle='#b71c1c';x.fillText('Cống K0+'+vn(f1(ck)),F.X(ck)+4,F.H-F.B-6);
  x.strokeStyle='#e53935';x.lineWidth=1.5;x.beginPath();x.moveTo(F.X(T3.secK),F.T);x.lineTo(F.X(T3.secK),F.H-F.B);x.stroke();x.fillStyle='#e53935';x.fillText('K0+'+vn(f1(T3.secK)),F.X(T3.secK)+4,F.T+20);
  BM.docF={X:F.X,L:F.L,W:F.W,R:F.R,k0:k0,k1:k1};var zt=-1e9,zb=1e9;R.forEach(function(q){q.res.forEach(function(r){if(r.m.g!=='dap')return;for(var i=0;i<r.s.length;i+=2)if(r.s[i]>=q.k0&&r.s[i]<=q.k1){zt=Math.max(zt,r.s[i+1]);zb=Math.min(zb,r.s[i+1]);}});});
  BM.tbl=tsTable(['Đập đất']);
  $('secLeg').innerHTML='';$('secNote').innerHTML='';}

/* ---- 3. mặt cắt dọc tràn + đường mặt nước ---- */
function tranGeom(){if(BM.tg)return BM.tg;var T=V.tran,p0=T.p0,p1=T.p1,Ln=Math.hypot(p1[0]-p0[0],p1[1]-p0[1]),dx=(p1[0]-p0[0])/Ln,dy=(p1[1]-p0[1])/Ln,gf={tran:1,noK:1};
  var res=slicePlane(p0[0],p0[1],-dy,dx,dx,dy,0,gf),ss=[];res.forEach(function(r){for(var i=0;i<r.s.length;i+=2)ss.push(r.s[i]);});var s0=Math.min.apply(null,ss),s1=Math.max.apply(null,ss),st=[];
  for(var s=Math.ceil(s0)+0.25;s<s1;s+=0.5){var M=zInt(res,s);if(!M.length)continue;var zb=M[0][1];var px=p0[0]+dx*s,py=p0[1]+dy*s,cr=slicePlane(px,py,dx,dy,-dy,dx,0,gf),hz=zb+0.4,os=[];
    cr.forEach(function(r){var g=r.s;for(var i=0;i<g.length;i+=4){var z1=g[i+1],z2=g[i+3];if((z1-hz)*(z2-hz)<=0&&z1!==z2)os.push(g[i]+(g[i+2]-g[i])*(hz-z1)/(z2-z1));}});
    var lo=-1e9,hi=1e9;os.forEach(function(o){if(o<-0.3&&o>lo)lo=o;if(o>0.3&&o<hi)hi=o;});st.push({s:s,zb:zb,B:(lo>-1e8&&hi<1e8)?hi-lo:NaN});}
  var lastB=40;st.forEach(function(q){if(isFinite(q.B)&&q.B>3&&q.B<70)lastB=q.B;else q.B=lastB;});BM.tg={res:res,st:st,s0:s0,s1:s1,dx:dx,dy:dy};return BM.tg;}
function tranFlow(G,Z){var g=9.81,n=0.014,st=G.st,ic=0,zc=-1e9;for(var i=0;i<st.length&&st[i].s<st[0].s+70;i++)if(st[i].zb>zc+0.005){zc=st[i].zb;ic=i;}for(var j=ic+1;j<st.length&&st[j].zb>=zc-0.01;j++)ic=j;/* ngưỡng đỉnh rộng: mặt cắt phân giới ở mép hạ lưu ngưỡng */
  var Q=HTSIM.qTran(Z,S.p),out={Q:Q,ic:ic,zc:zc,ws:[],E:[]};if(Q<=0.01)return out;var q=Q/st[ic].B,hc=Math.cbrt(q*q/g);out.hc=hc;out.Bc=st[ic].B;
  for(var i0=0;i0<ic;i0++)out.ws.push([st[i0].s,Math.max(Z,st[i0].zb)]);
  var h=hc,sf=function(h,B){var v=Q/(B*h),Rh=B*h/(B+2*h);return n*n*v*v/Math.pow(Rh,4/3);};out.ws.push([st[ic].s,st[ic].zb+h]);out.E.push([st[ic].s,st[ic].zb+h+Math.pow(Q/(st[ic].B*h),2)/2/g]);
  var best=null;for(var i=ic+1;i<st.length;i++){var a=st[i-1],b=st[i],ds=b.s-a.s;if(ds>1.5||a.zb-b.zb>2)break;var E1=a.zb+h+Math.pow(Q/(a.B*h),2)/2/g,S1=sf(h,a.B),hcb=Math.cbrt(Math.pow(Q/b.B,2)/g);
    var f=function(x){return b.zb+x+Math.pow(Q/(b.B*x),2)/2/g+0.5*(S1+sf(x,b.B))*ds-E1;};var hn;if(f(hcb)>0)hn=hcb;else{var lo=1e-3,hi=hcb;for(var it=0;it<50;it++){var m=(lo+hi)/2;if(f(m)>0)lo=m;else hi=m;}hn=(lo+hi)/2;}
    h=hn;out.ws.push([b.s,b.zb+h]);var v=Q/(b.B*h);out.E.push([b.s,b.zb+h+v*v/2/g]);best={s:b.s,zb:b.zb,h:h,v:v,B:b.B,Fr:v/Math.sqrt(g*h)};}
  out.bt=best;return out;}
/* ---- kênh dẫn hạ lưu tràn: nối tiếp sau bể tiêu năng, dò theo đường trũng của địa hình (ưu tiên địa hình 2023 bóc phủ) ---- */
function gzH(x,y){var a=z23(x,y);return isNaN(a)?demZ(x,y):a;}
/* mặt cắt kênh nối tiếp theo thiết kế đoạn MC XV trong mô hình Revit tràn: đáy 19,5 m, mái lát BT M250 hệ số 1,15 cao 2,7 m; phía trên đào đất mái 1:1,5 tới mặt đất */
var KB=19.5,KM1=1.15,KHL=2.7,KM2=1.5;
function kZ(zb,hb,a){return a<=hb?zb:a<=hb+KHL*KM1?zb+(a-hb)/KM1:zb+KHL+(a-hb-KHL*KM1)/KM2;}
function kenhHD(){if(BM.kh)return BM.kh;var G=tranGeom(),p0=V.tran.p0,E=G.st[G.st.length-1],x=p0[0]+G.dx*E.s,y=p0[1]+G.dy*E.s,h=Math.atan2(G.dy,G.dx),P=[[x,y]],ds=4,L=0,D2R=Math.PI/180;
  var cs=function(x,y,a,hw){var n=0,s=0;for(var o=-hw;o<=hw;o+=2){var z=gzH(x-Math.sin(a)*o,y+Math.cos(a)*o);if(!isNaN(z)){s+=z;n++;}}return n>=hw?s/n:NaN;};
  /* 25 m đầu đi thẳng theo tim tràn (sân sau bể), sau đó mỗi bước 4 m chọn hướng trũng nhất trong ±6°, nhìn trước 8-24 m */
  while(L<700){var a0=h,bz=1e9,ba=null;if(L>=25)for(var da=-6;da<=6;da+=2){var a=h+da*D2R,sz=0,ok=1;for(var k=2;k<=6;k++){var z=cs(x+Math.cos(a)*4*k,y+Math.sin(a)*4*k,a,8);if(isNaN(z)){ok=0;break;}sz+=z;}if(!ok)continue;sz=sz/5+0.015*Math.abs(da);if(sz<bz){bz=sz;ba=a;}}
    else ba=h;if(ba===null)break;h=ba;x+=Math.cos(h)*ds;y+=Math.sin(h)*ds;if(isNaN(gzH(x,y)))break;P.push([x,y]);L+=ds;}
  /* làm trơn tuyến */
  for(var it=0;it<3;it++)P=P.map(function(p,i){if(i<8||i>=P.length-2)return p;return [(P[i-2][0]+P[i-1][0]+p[0]+P[i+1][0]+P[i+2][0])/5,(P[i-2][1]+P[i-1][1]+p[1]+P[i+1][1]+P[i+2][1])/5];});
  var n=P.length,ch=[0],tx=[],gc=[];for(var i=1;i<n;i++)ch.push(ch[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));
  for(i=0;i<n;i++){var a=P[Math.max(0,i-1)],b=P[Math.min(n-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;tx.push([(b[0]-a[0])/l,(b[1]-a[1])/l]);}
  var bw=function(c){return KB;},m=KM1;
  for(i=0;i<n;i++){var hw=bw(ch[i])/2,s=0,c=0;for(var o=-hw;o<=hw;o+=2){var z=gzH(P[i][0]-tx[i][1]*o,P[i][1]+tx[i][0]*o);if(!isNaN(z)){s+=z;c++;}}gc.push(c?s/c:NaN);}
  for(i=0;i<n;i++)if(isNaN(gc[i]))gc[i]=gc[i-1];
  var gs=gc.map(function(z,i){var s=0,c=0;for(var j=Math.max(0,i-3);j<=Math.min(n-1,i+3);j++){s+=gc[j];c++;}return s/c;});
  /* đáy kênh: bắt đầu bằng cao độ cuối bể, đi theo địa hình, luôn thấp hơn mặt đất ≥0,5 m và dốc xuống tối thiểu i=0,003 */
  var bed=[E.zb];for(i=1;i<n;i++)bed.push(Math.min(bed[i-1]-0.003*(ch[i]-ch[i-1]),gs[i]-0.5,E.zb));
  var S=[];for(i=0;i<n;i++){var b=bw(ch[i]),hb=b/2,nx=-tx[i][1],ny=tx[i][0],top=function(sg){for(var o=hb;o<hb+60;o+=0.5){var g=gzH(P[i][0]+nx*o*sg,P[i][1]+ny*o*sg),zc=kZ(bed[i],hb,o);if(isNaN(g)||zc>=g)return {o:Math.max(o,hb+KHL*KM1),z:isNaN(g)?zc:Math.max(g,kZ(bed[i],hb,hb+KHL*KM1))};}return {o:hb+60,z:kZ(bed[i],hb,hb+60)};};
    var j0=Math.max(0,i-3),j1=Math.min(n-1,i+3),i0=Math.max(0.002,(bed[j0]-bed[j1])/Math.max(1,ch[j1]-ch[j0]));S.push({x:P[i][0],y:P[i][1],nx:nx,ny:ny,c:ch[i],b:b,zb:bed[i],zg:gc[i],L:top(1),R:top(-1),i0:i0});}
  /* làm trơn mép bờ kênh (bỏ răng cưa do địa hình), mái giữ phẳng 1:m */
  ['L','R'].forEach(function(sd){var o=S.map(function(q){return q[sd].o;});S.forEach(function(q,i){var s=0,c=0;for(var j=Math.max(0,i-4);j<=Math.min(S.length-1,i+4);j++){s+=o[j];c++;}var oo=s/c;q[sd]={o:oo,z:kZ(q.zb,q.b/2,oo)};});});
  BM.kh={S:S,m:m,n:0.035,L:ch[n-1],E:E};return BM.kh;}
/* độ sâu dòng đều trong kênh hình thang theo Manning */
function kenhH(K,Q){var g=9.81;K.S.forEach(function(q){if(!(Q>0.01)){q.h=0;q.v=0;return;}var f=function(h){var A=(q.b+K.m*h)*h,P=q.b+2*h*Math.sqrt(1+K.m*K.m);return A*Math.pow(A/P,2/3)*Math.sqrt(q.i0)/K.n-Q;},lo=1e-3,hi=20;for(var it=0;it<50;it++){var md=(lo+hi)/2;if(f(md)>0)hi=md;else lo=md;}q.h=(lo+hi)/2;q.v=Q/((q.b+K.m*q.h)*q.h);});
  /* mặt nước không được dâng lên về phía hạ lưu: lấy bao từ hạ lưu ngược lên (nước dềnh sau chỗ thắt/đáy bằng) */
  var S=K.S,ws=S.map(function(q){return q.zb+q.h;});for(var i=ws.length-2;i>=0;i--)ws[i]=Math.max(ws[i],ws[i+1]+0.0005*(S[i+1].c-S[i].c));
  S.forEach(function(q,i){q.h=ws[i]-q.zb;q.v=Q>0.01?Q/((q.b+K.m*q.h)*q.h):0;});}
/* tia phun từ mũi phun rơi xuống bể */
function kHn(Q,i,bb,mm,n){if(!(Q>0.01))return 0;var lo=1e-3,hi=15;for(var k=0;k<50;k++){var h=(lo+hi)/2,A=(bb+mm*h)*h,P=bb+2*h*Math.sqrt(1+mm*mm);if(A*Math.pow(A/P,2/3)*Math.sqrt(i)/n>Q)hi=h;else lo=h;}return (lo+hi)/2;}
function tranJet(G,W,zt){var bt=W.bt;if(!bt)return null;var ia=G.st.findIndex(function(q){return q.s>=bt.s-3;}),a=G.st[ia],th=Math.atan2(bt.zb-a.zb,bt.s-a.s);th=Math.max(10*Math.PI/180,Math.min(40*Math.PI/180,th));
  var v=bt.v,z0=bt.zb+bt.h,J=[];for(var t=0;t<6;t+=0.05){var s=bt.s+v*Math.cos(th)*t,z=z0+v*Math.sin(th)*t-4.905*t*t;J.push([s,z]);if(z<zt&&t>0.2)break;}return {J:J,th:th};}
/* lưới kênh (đáy + mái + dải đất hai bên) */
function kenhMesh(){var THREE=window.THREE,K=kenhHD(),pos=[],col=[],idx=[],cG=[0.55,0.6,0.42],cM=[0.56,0.53,0.48],cB=[0.42,0.4,0.37];
  K.S.forEach(function(q,i){var hb=q.b/2,pts=[[q.L.o+2.5,q.L.z,cG],[q.L.o,q.L.z,cM],[hb,q.zb,cB],[-hb,q.zb,cB],[-q.R.o,q.R.z,cM],[-q.R.o-2.5,q.R.z,cG]];
    pts.forEach(function(p){var g=gzH(q.x+q.nx*p[0],q.y+q.ny*p[0]);var z=(p===pts[0]||p===pts[5])&&!isNaN(g)?g:p[1];pos.push(q.x+q.nx*p[0],q.y+q.ny*p[0],z+0.05);col.push(p[2][0],p[2][1],p[2][2]);});
    if(i>0){var a=(i-1)*6,b=i*6;for(var k=0;k<5;k++)idx.push(a+k,b+k,a+k+1,a+k+1,b+k,b+k+1);}});
  var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();return g;}
/* BIM: dải địa hình quanh tràn + kênh hạ lưu (cắt từ địa hình 2023/UAV), kênh đào vào đất, mép ngoài mờ dần */
function corrPatch(){var THREE=window.THREE,G=tranGeom(),K=kenhHD(),p0=V.tran.p0,nx=-G.dy,ny=G.dx,ST=[],m=K.m;
  for(var s=G.st[0].s-12;s<K.E.s;s+=3){var q=G.st.reduce(function(a,c){return Math.abs(c.s-s)<Math.abs(a.s-s)?c:a;});ST.push({x:p0[0]+G.dx*s,y:p0[1]+G.dy*s,nx:nx,ny:ny,t:1,hb:q.B/2+1.2,zb:q.zb});}
  K.S.forEach(function(q){ST.push({x:q.x,y:q.y,nx:q.nx,ny:q.ny,t:2,b:q.b,zb:q.zb,oL:q.L.o,oR:q.R.o});});
  var W=60,dO=2,no=Math.round(2*W/dO)+1,pos=[],col=[],idx=[],cG=[0.47,0.55,0.33],cS=[0.58,0.5,0.38],cR=[0.71,0.71,0.69],cB=[0.6,0.6,0.58];
  ST.forEach(function(q,i){for(var k=0;k<no;k++){var o=-W+k*dO,x=q.x+q.nx*o,y=q.y+q.ny*o,g=gzH(x,y),z=g,c,f;
      if(!(g===g))g=q.zb+3;z=g;
      if(q.t===1){if(Math.abs(o)<q.hb){z=Math.min(g,q.zb-0.4);}c=null;}
      else{var a=Math.abs(o),top=o>0?q.oL:q.oR,zc=kZ(q.zb,q.b/2,a);if(a<=top+0.5&&zc<z){z=zc;c=a<q.b/2?cB:a<=q.b/2+KHL*KM1?cR:cS;}}
      if(!c){var gx=gzH(x+2,y)-gzH(x-2,y),gy=gzH(x,y+2)-gzH(x,y-2),sl=Math.min(1,Math.hypot(gx,gy)/4/0.8);sl=sl===sl?sl:0;c=[cG[0]+(cS[0]-cG[0])*sl,cG[1]+(cS[1]-cG[1])*sl,cG[2]+(cS[2]-cG[2])*sl];}
      var e=Math.min(1,(W-Math.abs(o))/18),ee=Math.min(1,Math.min(i,ST.length-1-i)/6);f=Math.max(0,Math.min(e,ee));f=f*f*(3-2*f);
      pos.push(x,y,z);col.push(c[0],c[1],c[2],f);}
    if(i>0){var a0=(i-1)*no,b0=i*no;for(var k=0;k<no-1;k++)idx.push(a0+k,a0+k+1,b0+k,a0+k+1,b0+k+1,b0+k);}});
  /* bỏ gai nhọn (cây sót trong DEM UAV, ô thiếu điểm): đỉnh cao hơn trung bình 8 điểm quanh > 2,5 m thì hạ về trung bình (bỏ qua lòng kênh/tràn) */
  var nS=ST.length,Z=new Float32Array(nS*no);for(var i=0;i<nS*no;i++)Z[i]=pos[i*3+2];
  for(var it=0;it<3;it++)for(var i=1;i<nS-1;i++)for(var k=1;k<no-1;k++){var j=i*no+k,s=0;for(var di=-1;di<=1;di++)for(var dk=-1;dk<=1;dk++)if(di||dk)s+=Z[j+di*no+dk];s/=8;if(Z[j]>s+2.5){Z[j]=s;pos[j*3+2]=s;}}
  var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,4));g.setIndex(idx);g.computeVertexNormals();return g;}
function kenh3D(){var THREE=window.THREE;if(!THREE||!T3.rv||!T3.rvb||BM.kmesh||!window.Z23W)return;var g=kenhMesh(),mt=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  var pg=corrPatch(),pm=new THREE.MeshLambertMaterial({vertexColors:true,transparent:true,side:THREE.DoubleSide,clippingPlanes:[T3.clipP]});
  BM.kmesh=[new THREE.Mesh(g,mt),new THREE.Mesh(pg,pm)];BM.kmesh[1].renderOrder=1;if(!T3.rv.children.some(function(me){return me.userData.rv&&/^Kenh HL|kênh đoạn 3/.test(me.userData.rv.m);}))T3.rv.add(BM.kmesh[0]);/* BIM: chỉ mô hình Revit (tràn + kênh), không thêm dải địa hình */
  /* hạ địa hình trong hành lang kênh để không che kênh */
  var u=T3.terr&&T3.terr.userData,K=BM.kh;if(!u||!u.zb)return;var S=K.S;
  for(var i=1;i<S.length;i++){var A=S[i-1],B=S[i],w=Math.max(A.L.o,A.R.o,B.L.o,B.R.o)+2,x0=Math.min(A.x,B.x)-w,x1=Math.max(A.x,B.x)+w,y0=Math.min(A.y,B.y)-w,y1=Math.max(A.y,B.y)+w;
    var c0=Math.max(0,Math.floor((x0-DEM.x0)/DX)),c1=Math.min(NX-1,Math.ceil((x1-DEM.x0)/DX)),r0=Math.max(0,Math.floor((DEM.y0-y1)/DX)),r1=Math.min(NY-1,Math.ceil((DEM.y0-y0)/DX)),dx=B.x-A.x,dy=B.y-A.y,ll=dx*dx+dy*dy;
    for(var r=r0;r<=r1;r++)for(var c=c0;c<=c1;c++){var X=DEM.x0+c*DX,Y=DEM.y0-r*DX,t=((X-A.x)*dx+(Y-A.y)*dy)/ll;if(t<0||t>1)continue;var o=(-(X-A.x)*dy+(Y-A.y)*dx)/Math.sqrt(ll),zb=A.zb+(B.zb-A.zb)*t,b=A.b+(B.b-A.b)*t,ot=o>0?A.L.o:A.R.o;
      if(Math.abs(o)>ot+1)continue;var z=kZ(zb,b/2,Math.abs(o))-0.4,k=r*NX+c;if(z<u.zb[k])u.zb[k]=z;if(u.bl&&!(u.bl[k]<=z))u.bl[k]=z;}}
  applyBurn();}
function bimTran(){var cv=$('chSec');if(!rvReady())return;var G=tranGeom(),Z=S.wz||LV.MNDBT,W=tranFlow(G,Z),zmn=1e9,zmx=-1e9;
  G.res.forEach(function(r){for(var i=1;i<r.s.length;i+=2){zmn=Math.min(zmn,r.s[i]);zmx=Math.max(zmx,r.s[i]);}});var K=window.Z23W?kenhHD():null,sE=K?K.E.s:G.s1;if(K){kenhH(K,W.Q);K.S.forEach(function(q){zmn=Math.min(zmn,q.zb);});}  var F=frame(cv,G.s0-15,K?sE+K.L+5:G.s1+10,Math.floor(zmn-1),Math.ceil(Math.max(zmx,Z)+1.5),'khoảng cách dọc tim tràn (m), từ hồ ra hạ lưu'),x=F.x;
  if(W.ws.length){x.fillStyle=css('--water');x.globalAlpha=.55;x.beginPath();x.moveTo(F.X(G.s0-15),F.Z(Z));W.ws.forEach(function(p){x.lineTo(F.X(p[0]),F.Z(p[1]));});for(var i=W.ws.length-1;i>=0;i--){var st=G.st[i];x.lineTo(F.X(W.ws[i][0]),F.Z(st?st.zb:W.ws[i][1]));}x.lineTo(F.X(G.s0-15),F.Z(G.st[0].zb));x.closePath();x.fill();x.globalAlpha=1;}
  else{x.fillStyle=css('--water');x.globalAlpha=.4;x.fillRect(F.X(G.s0-15),F.Z(Z),F.X(G.s0)-F.X(G.s0-15),F.Z(zmn-1)-F.Z(Z));x.globalAlpha=1;}
  if(K){var gl=K.S.map(function(q){return [sE+q.c,q.zg];}),bl=K.S.map(function(q){return [sE+q.c,q.zb];});x.fillStyle='#d7c9a8';x.beginPath();x.moveTo(F.X(gl[0][0]),F.Z(zmn-1));gl.forEach(function(p){x.lineTo(F.X(p[0]),F.Z(p[1]));});x.lineTo(F.X(gl[gl.length-1][0]),F.Z(zmn-1));x.closePath();x.fill();
    if(W.Q>0.01){var zt=K.S[0].zb+K.S[0].h;x.fillStyle=css('--water');x.globalAlpha=.55;x.beginPath();x.moveTo(F.X(sE),F.Z(K.S[0].zb));K.S.forEach(function(q){x.lineTo(F.X(sE+q.c),F.Z(q.zb+q.h));});for(var i=K.S.length-1;i>=0;i--)x.lineTo(F.X(sE+K.S[i].c),F.Z(K.S[i].zb));x.closePath();x.fill();
      var Jt=tranJet(G,W,zt);if(Jt){var sl=Jt.J[Jt.J.length-1][0];x.fillRect(F.X(sl-2),F.Z(zt),F.X(sE)-F.X(sl-2),F.Z(K.S[0].zb)-F.Z(zt));}x.globalAlpha=1;if(Jt)poly(F,Jt.J,'#0d47a1',1.8,[3,2]);poly(F,K.S.map(function(q){return [sE+q.c,q.zb+q.h];}),'#0d47a1',1.8);
      var qm=K.S[Math.floor(K.S.length/2)];x.fillStyle='#0d47a1';var q0=K.S[0];x.fillText('Kênh hạ lưu: đầu kênh h '+vn(q0.h.toFixed(2))+' m · v '+vn(q0.v.toFixed(1))+' m/s; giữa kênh h '+vn(qm.h.toFixed(2))+' m · v '+vn(qm.v.toFixed(1))+' m/s',F.X(sE+5),F.Z(Math.max(q0.zb+q0.h,qm.zb+qm.h))-10);}
    poly(F,gl,'#8d6e63',1.2);poly(F,bl,'#5d4037',1.6);x.fillStyle='#5d4037';x.fillText('Đáy kênh dẫn hạ lưu (theo địa hình 2023)',F.X(sE+8),F.Z(K.S[0].zb)+14);}
  fillRes(F,G.res);if(W.ws.length){poly(F,W.ws,'#0d47a1',1.8);poly(F,W.E,'#f9a825',1.2,[5,4]);}
  lvl(F,LV.nguong,'Ngưỡng TK '+sgn(LV.nguong),css('--mute'));x.fillStyle=css('--acc');x.fillText('MN hồ '+sgn(Z),F.X(G.s0-15)+4,F.Z(Z)-4);
  if(W.bt){x.fillStyle='#0d47a1';x.fillText('h '+vn(W.bt.h.toFixed(2))+' m · Fr '+vn(W.bt.Fr.toFixed(1)),F.X(W.bt.s)-40,F.Z(W.bt.zb+W.bt.h)-8);}
  var bw=G.st.map(function(q){return q.B;}),bmin=Math.min.apply(null,bw),bmax=Math.max.apply(null,bw);
  BM.tbl=tsTable(['Tràn xả lũ']);
  $('secLeg').innerHTML='';$('secNote').innerHTML='';}

/* ---- 4. mặt cắt dọc cống ---- */
function bimCong(){var cv=$('chSec');if(!rvReady())return;var c=V.revit.cong_ax,Ln=Math.hypot(c[1][0]-c[0][0],c[1][1]-c[0][1]),dx=(c[1][0]-c[0][0])/Ln,dy=(c[1][1]-c[0][1])/Ln,res=slicePlane(c[0][0],c[0][1],-dy,dx,dx,dy,0,{cong:1,dap:1});BM.last={res:res,kind:'cong',c:c,dx:dx,dy:dy};
  var zmn=1e9,zmx=-1e9,smn=1e9,smx=-1e9;res.forEach(function(r){for(var i=0;i<r.s.length;i+=2){if(r.m.g==='cong'){smn=Math.min(smn,r.s[i]);smx=Math.max(smx,r.s[i]);}zmn=Math.min(zmn,r.s[i+1]);zmx=Math.max(zmx,r.s[i+1]);}});
  smn-=25;smx+=25;var F=frame(cv,smn,smx,Math.floor(zmn-1),Math.ceil(zmx+1),'khoảng cách dọc tim cống (m), từ hồ ra hạ lưu'),x=F.x,wz=S.wz||LV.MNDBT;
  var we=smn;for(var s2=smn;s2<smx;s2+=0.5){var e=envTop(res,s2,{dap:1});if(isFinite(e)&&e>wz){we=s2;break;}}x.fillStyle=css('--water');x.globalAlpha=.35;x.fillRect(F.X(smn),F.Z(wz),F.X(we)-F.X(smn),F.Z(zmn-1)-F.Z(wz));x.globalAlpha=1;
  fillRes(F,res);lvl(F,LV.day_cong,'Đáy cống TK '+sgn(LV.day_cong),css('--mute'));lvl(F,LV.MNC,'MNC '+sgn(LV.MNC),css('--acc'));x.fillStyle=css('--acc');x.fillText('MN hồ '+sgn(wz),F.X(smn)+4,F.Z(wz)-4);
  var pz=1e9,ps=[1e9,-1e9],tw=-1e9;res.forEach(function(r){if(r.m.g!=='cong')return;for(var i=0;i<r.s.length;i+=2){if(/ong D1000/.test(r.m.m)){pz=Math.min(pz,r.s[i+1]);ps[0]=Math.min(ps[0],r.s[i]);ps[1]=Math.max(ps[1],r.s[i]);}tw=Math.max(tw,r.s[i+1]);}});
  BM.tbl=tsTable(['Cống lấy nước']);
  $('secLeg').innerHTML='';$('secNote').innerHTML='';}

function drawSecBIM(){var t=BM.tab;$('secH').textContent={tong:'Tổng thể công trình (mặt bằng)',ngang:'Mặt cắt ngang đập',doc:'Mặt cắt dọc tim đập',tran:'Mặt cắt dọc tràn xả lũ',cong:'Mặt cắt dọc cống lấy nước'}[t];
  BM.tbl='';if(t==='tong')bimTong();else if(t==='ngang')bimNgang();else if(t==='doc')bimDoc();else if(t==='tran')bimTran();else bimCong();$('secTbl').innerHTML=BM.tbl||'';bimClip();}
/* mặt phẳng cắt 3D + viền mặt cắt */
/* mặt cắt trong 3D: mặc định giữ nguyên toàn bộ công trình, chỉ vẽ mặt phẳng cắt mờ + vết cắt đỏ; tùy chọn ẩn phần phía trước để nhìn vào trong */
function bimClip(){if(!T3.clipP||!window.THREE)return;var THREE=window.THREE,show=T3.mode==='bim'&&BM.tab!=='tong'&&(!BM.solo||$('bclip').checked),on=show&&$('bclip').checked,P=T3.clipP;
  [T3.cutLn,T3.cutPl].forEach(function(o){if(o){T3.bim.remove(o);o.geometry.dispose();}});T3.cutLn=T3.cutPl=null;P.normal.set(0,0,1);P.constant=1e6;
  if(!show){render();return;}var t=BM.tab,px,py,nx,ny,tx,ty,res;
  if(t==='ngang'){var a=axisAt(T3.secK);px=a.x;py=a.y;nx=a.ny;ny=-a.nx;tx=a.nx;ty=a.ny;res=BM.last&&BM.last.kind==='ngang'?BM.last.res:null;}
  else if(t==='doc'){var A=V.axis,a0=A[0],a1=A[A.length-1],L=Math.hypot(a1[0]-a0[0],a1[1]-a0[1]);px=a0[0];py=a0[1];nx=(a1[1]-a0[1])/L;ny=-(a1[0]-a0[0])/L;}
  else if(t==='tran'){var G=tranGeom();px=V.tran.p0[0];py=V.tran.p0[1];nx=G.dy;ny=-G.dx;tx=G.dx;ty=G.dy;res=G.res;}
  else{var c=V.revit.cong_ax,Lc=Math.hypot(c[1][0]-c[0][0],c[1][1]-c[0][1]);px=c[0][0];py=c[0][1];tx=(c[1][0]-c[0][0])/Lc;ty=(c[1][1]-c[0][1])/Lc;nx=ty;ny=-tx;res=BM.last&&BM.last.kind==='cong'?BM.last.res:null;}
  BM.pn=[nx,ny];if(on){P.normal.set(nx,ny,0);P.constant=-(nx*px+ny*py);}
  if(res&&t!=='doc'){var s0=1e9,s1=-1e9,z0=1e9,z1=-1e9;res.forEach(function(r){for(var i=0;i<r.s.length;i+=2){s0=Math.min(s0,r.s[i]);s1=Math.max(s1,r.s[i]);z0=Math.min(z0,r.s[i+1]);z1=Math.max(z1,r.s[i+1]);}});
    s0-=6;s1+=6;z0-=2;z1+=3;var pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.Float32BufferAttribute([px+tx*s0,py+ty*s0,z0,px+tx*s1,py+ty*s1,z0,px+tx*s1,py+ty*s1,z1,px+tx*s0,py+ty*s0,z1],3));pg.setIndex([0,1,2,0,2,3]);
    T3.cutPl=new THREE.Mesh(pg,new THREE.MeshBasicMaterial({color:0xe53935,transparent:true,opacity:on?0.08:0.18,side:THREE.DoubleSide,depthWrite:false}));T3.cutPl.renderOrder=4;T3.bim.add(T3.cutPl);}
  if(res){var v=[];res.forEach(function(r){var g=r.s;for(var i=0;i<g.length;i+=4){v.push(px+tx*g[i],py+ty*g[i],g[i+1],px+tx*g[i+2],py+ty*g[i+2],g[i+3]);}});var gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
    T3.cutLn=new THREE.LineSegments(gg,new THREE.LineBasicMaterial({color:0xd32f2f,depthTest:on}));T3.cutLn.renderOrder=5;T3.bim.add(T3.cutLn);}render();}
function bimLook(){var t=BM.tab;if(!T3.cam||!T3.clipP)return;var c;if(t==='tong'){T3.cam.position.set(560,-520,420);T3.ct.target.set(-30,60,30);T3.ct.update();render();return;}
  if(t==='ngang'){var a=axisAt(T3.secK);c=[a.x+a.nx*15,a.y+a.ny*15,30];}else if(t==='doc'){var A=V.axis,m=A[A.length>>1];c=[m[0],m[1],30];}
  else if(t==='tran'){var G=tranGeom(),s=(G.s0+G.s1)/2;c=[V.tran.p0[0]+G.dx*s,V.tran.p0[1]+G.dy*s,33];}else{var cc=V.revit.cong_ax;c=[(cc[0][0]+cc[1][0])/2,(cc[0][1]+cc[1][1])/2,30];}
  var N=BM.pn||[-0.6,-0.8],d=t==='doc'?560:t==='tran'?200:t==='cong'?170:190,nx=N[0],ny=N[1];
  T3.cam.position.set(c[0]-nx*d,c[1]-ny*d,c[2]+d*0.28);T3.ct.target.set(c[0],c[1],c[2]);T3.ct.update();render();}
function bimUI(){var gs={};(T3.rvd||[]).forEach(function(r){(gs[r.m.g]=gs[r.m.g]||[]).push(r.m);});
  $('bmat').innerHTML=Object.keys(gs).map(function(g){var seen={};return '<div style="margin:4px 0"><label class="f"><input type="checkbox" class="bgr" data-g="'+g+'" checked> <b>'+GNM[g]+'</b></label><div style="padding-left:20px;columns:2;column-gap:10px">'+
    gs[g].filter(function(m){if(seen[m.m])return false;seen[m.m]=1;return true;}).map(function(m){return '<label class="f" style="font-size:12px;display:block"><input type="checkbox" class="bmt" data-k="'+esc(matKey(m))+'" checked> <i style="width:10px;height:9px;display:inline-block;border:1px solid #666;background:'+rgbOf(m)+'"></i> '+esc(m.m)+'</label>';}).join('')+'</div></div>';}).join('');}
$('bmat').addEventListener('change',function(e){var t=e.target;if(t.classList.contains('bgr')){var g=t.dataset.g;document.querySelectorAll('#bmat .bmt').forEach(function(c){if(c.dataset.k.split('|')[0]===g){c.checked=t.checked;BM.mvis[c.dataset.k]=t.checked;}});}
  else if(t.classList.contains('bmt'))BM.mvis[t.dataset.k]=t.checked;bimVis();BM.cache={};render();drawSec();});
document.querySelectorAll('#secTabs button').forEach(function(b){b.onclick=function(){BM.tab=b.dataset.t;document.querySelectorAll('#secTabs button').forEach(function(q){q.classList.toggle('on',q===b);});$('kRow').style.display=(T3.mode==='dia'||BM.tab==='ngang'||BM.tab==='doc')?'':'none';drawSec();bimLook();};});
$('bclip').onchange=function(){bimClip();if(this.checked)bimLook();};$('blook').onclick=bimLook;
function secShow(){var c=$('secCard');if(c&&c.classList.contains('min'))$('secMin').click();}
$('secKr').oninput=function(){T3.secK=+this.value;$('secKv').textContent='K0+'+vn(f1(T3.secK));secLine();secShow();drawSec();};
$('secCoc').onchange=function(){if(this.value==='')return;T3.secK=+this.value;$('secKr').value=T3.secK;$('secKv').textContent='K0+'+vn(f1(T3.secK));secLine();secShow();drawSec();};
(function(){var A=V.axis;$('secKr').min=Math.max(0,A[0][2]);$('secKr').max=A[A.length-1][2];$('secKr').value=T3.secK;$('secKv').textContent='K0+'+vn(f1(T3.secK));
  $('secCoc').innerHTML='<option value="">— cọc —</option>'+A.filter(function(a){return a[3]&&a[2]>=0;}).map(function(a){return '<option value="'+a[2]+'">'+esc(a[3])+' · K0+'+vn(f1(a[2]))+'</option>';}).join('');})();
$('chSec').addEventListener('click',function(e){if(T3.mode==='bim'&&BM.tab==='tong'&&BM.planF){var b0=this.getBoundingClientRect(),P=BM.planF,Y=P.cx+(e.clientX-b0.left-P.W/2)/P.sc,X=P.cy+(e.clientY-b0.top-P.H/2)/P.sc,pr=projAxis(X,Y);
    if(Math.abs(pr.o)<150&&pr.k>=0&&pr.k<=V.axis[V.axis.length-1][2]){T3.secK=pr.k;$('secKr').value=pr.k;$('secKv').textContent='K0+'+vn(f1(pr.k));secLine();secShow();document.querySelector('#secTabs button[data-t=ngang]').click();}return;}
  if(T3.mode!=='bim'||BM.tab!=='doc'||!BM.docF)return;var b=this.getBoundingClientRect(),xx=e.clientX-b.left,D=BM.docF,k=D.k0-5+(xx-D.L)/(D.W-D.L-D.R)*(D.k1-D.k0+10);
  if(k<0||k>D.k1)return;T3.secK=k;$('secKr').value=k;$('secKv').textContent='K0+'+vn(f1(k));document.querySelector('#secTabs button[data-t=ngang]').click();});

/* ---- nước chảy qua tràn (động): mặt nước theo đường mặt nước tính được, vân nước trôi theo vận tốc ---- */
function flowTex(){if(BM.ftex)return BM.ftex;var THREE=window.THREE,c=document.createElement('canvas');c.width=256;c.height=64;var x=c.getContext('2d');x.fillStyle='#2f86c4';x.fillRect(0,0,256,64);
  for(var i=0;i<70;i++){var y=Math.random()*64,l=20+Math.random()*60,X=Math.random()*256,a=0.25+Math.random()*0.5;x.strokeStyle='rgba(255,255,255,'+a+')';x.lineWidth=1+Math.random()*1.5;x.beginPath();x.moveTo(X,y);x.lineTo(X+l,y+(Math.random()-0.5)*3);x.stroke();}
  var t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;BM.ftex=t;return t;}
function tranWater3D(){var THREE=window.THREE;if(!THREE||!T3.rvd||!T3.dia)return;if(!window.Z23W){load23w(function(){kenh3D();tranWater3D();});return;}kenh3D();var Z=S.wz||LV.MNDBT;
  [BM.fw1,BM.fw2].forEach(function(m){if(m){m.parent.remove(m);}});if(BM.fgeo){BM.fgeo.dispose();BM.fgeo=null;}BM.fw1=BM.fw2=null;
  var G=tranGeom(),Wf=tranFlow(G,Z);BM.flowQ=Wf.Q;if(!(Wf.Q>0.05)||!$('flowtog').checked){flowLoop();return;}
  var p0=V.tran.p0,nx=-G.dy,ny=G.dx,pos=[],uv=[],idx=[],u=0,ic=Wf.ic,n=0,vmax=0;
  for(var i=0;i<Wf.ws.length;i++){var st=G.st[i];if(!st)break;var s=Wf.ws[i][0],z=Wf.ws[i][1]+0.03,hw=Math.max(1,st.B/2-0.25),cx=p0[0]+G.dx*s,cy=p0[1]+G.dy*s;
    if(i<ic)z=Math.max(st.zb+0.05,Z);if(i>0){var v=i>=ic?Wf.Q/(st.B*Math.max(0.05,Wf.ws[i][1]-st.zb)):0.6;u+=(s-Wf.ws[i-1][0])/(4+0.15*v);vmax=Math.max(vmax,v);}
    pos.push(cx+nx*hw,cy+ny*hw,z,cx-nx*hw,cy-ny*hw,z);uv.push(u,0,u,hw/4);if(n>0){var a=2*(n-1);idx.push(a,a+1,a+2,a+1,a+3,a+2);}n++;}
  /* tia phun + nước trong bể + dòng chảy trong kênh hạ lưu */
  var K=kenhHD();kenhH(K,Wf.Q);var K0=K.S[0],zt=K0.zb+K0.h,J=tranJet(G,Wf,zt),strip=function(L){var b0=pos.length/3;L.forEach(function(p,i){pos.push(p[0]+p[3]*p[5],p[1]+p[4]*p[5],p[2],p[0]-p[3]*p[5],p[1]-p[4]*p[5],p[2]);uv.push(p[6],0,p[6],p[5]/4);if(i>0){var a=b0+2*(i-1);idx.push(a,a+1,a+2,a+1,a+3,a+2);}});};
  if(J){var L1=[],u1=u,bw=Wf.bt.B/2-0.25;J.J.forEach(function(q,i){if(i>0)u1+=(q[0]-J.J[i-1][0])/(4+0.15*Wf.bt.v);var w=bw*(1+0.12*i/J.J.length);L1.push([p0[0]+G.dx*q[0],p0[1]+G.dy*q[0],q[1]+0.03,nx,ny,w,u1]);});strip(L1);
    var sl=J.J[J.J.length-1][0],L2=[],u2=u1,hk=kHn(Wf.Q,0.01,19.5,KM1,0.014),vk=Wf.Q/((19.5+KM1*hk)*hk);
    /* kênh đoạn 1–2 (MC XIV, XV) trong mô hình tràn: dòng đều trên đáy dốc ≈ 1 %, không còn chỗ trống giữa tia phun và kênh nối tiếp */
    G.st.forEach(function(st,i){if(st.s<sl-2||st.s<Wf.bt.s+1)return;var cx=p0[0]+G.dx*st.s,cy=p0[1]+G.dy*st.s,zw=Math.max(st.zb+hk,i===G.st.length-1?zt:0);if(L2.length)u2+=(st.s-G.st[i-1].s)/(4+0.15*vk);L2.push([cx,cy,zw+0.03,nx,ny,Math.max(1,st.B/2-0.15+KM1*hk),u2]);});if(L2.length>1)strip(L2);
    var L3=[],u3=u2;K.S.forEach(function(q,i){if(i>0)u3+=(q.c-K.S[i-1].c)/(4+0.15*q.v);L3.push([q.x,q.y,q.zb+q.h+0.04,q.nx,q.ny,q.b/2+K.m*q.h,u3]);vmax=Math.max(vmax,q.v);});strip(L3);}
  if(n<2){flowLoop();return;}var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();BM.fgeo=g;
  var mat=BM.fmat||(BM.fmat=new THREE.MeshBasicMaterial({map:flowTex(),transparent:true,opacity:.88,side:THREE.DoubleSide,depthWrite:false}));
  BM.fw1=new THREE.Mesh(g,mat);BM.fw1.renderOrder=3;BM.fw1.userData.nm='Dòng chảy';T3.rvb.add(BM.fw1);BM.fw2=new THREE.Mesh(g,mat);BM.fw2.renderOrder=3;T3.rv.add(BM.fw2);BM.fspd=Math.min(3,0.4+vmax/6);flowLoop();render();}
function flowLoop(){if(BM.fraf)return;var last=0;var tick=function(t){BM.fraf=null;var run=BM.fgeo&&$('flowtog').checked&&$('v-antoan').classList.contains('on');if(!run)return;
    if(t-last>33){BM.ftex.offset.x-=0.02*BM.fspd;last=t;render();}BM.fraf=requestAnimationFrame(tick);};BM.fraf=requestAnimationFrame(tick);}
$('flowtog').onchange=function(){tranWater3D();};
$('secMin').onclick=function(){var c=$('secCard');c.classList.toggle('min');this.textContent='✕';resize3D();if(!c.classList.contains('min'))drawSec();};
$('secOpen').onclick=function(){secShow();drawSec();};

/* ---- trình diễn từng hạng mục: chỉ giữ đập / tràn / cống trong mô hình BIM ---- */
function bimVis(){if(!T3.rvb)return;var g=BM.solo||'';T3.rvb.children.forEach(function(me){var rv=me.userData.rv;me.visible=rv?(BM.mvis[matKey(rv)]!==false&&(!g||rv.g===g)):(!g||g==='tran');});
  if(T3.bwater)T3.bwater.visible=!g&&$('wtog').checked;}
function soloFit(){var THREE=window.THREE,g=BM.solo;if(!g||!THREE)return;var bx=new THREE.Box3();T3.rvb.children.forEach(function(me){if(me.visible&&me.userData.rv&&me.userData.rv.g===g)bx.expandByObject(me);});if(bx.isEmpty())return;
  var c=bx.getCenter(new THREE.Vector3()),A=g==='tran'?[V.tran.p0,V.tran.p1]:g==='cong'?V.revit.cong_ax:g==='nql'?[[bx.min.x,bx.min.y],[bx.max.x,bx.min.y]]:[V.axis[0],V.axis[V.axis.length-1]],ax=A[1][0]-A[0][0],ay=A[1][1]-A[0][1],l=Math.hypot(ax,ay);ax/=l;ay/=l;
  /* chiều dài hạng mục theo trục của nó */
  var cs=[[bx.min.x,bx.min.y],[bx.max.x,bx.min.y],[bx.min.x,bx.max.y],[bx.max.x,bx.max.y]].map(function(p){return (p[0]-c.x)*ax+(p[1]-c.y)*ay;}),Lh=Math.max.apply(null,cs.map(Math.abs));
  if(g==='tran'&&BM.kh){var e=BM.kh.S[BM.kh.S.length-1];}
  var sd={dap:1,tran:-1,cong:1,nql:1}[g],nx=-ay*sd,ny=ax*sd,dir=[0.3*ax+0.85*nx,0.3*ay+0.85*ny,0.55],dl=Math.hypot(dir[0],dir[1],dir[2]),cam=T3.cam,th=Math.tan(cam.fov*Math.PI/360),hf=th*cam.aspect,d=Math.max(Lh/hf,(bx.max.z-bx.min.z)/th)*1.15;
  cam.position.set(c.x+dir[0]/dl*d,c.y+dir[1]/dl*d,c.z+dir[2]/dl*d);T3.ct.target.copy(c);T3.ct.update();render();}
function setSolo(g){BM.solo=g||null;document.querySelectorAll('#solo button').forEach(function(b){b.classList.toggle('on',b.dataset.g===(g||''));});if(T3.mode!=='bim')setMode('bim');bimVis();
  var tab={'':'tong',dap:'ngang',tran:'tran',cong:'cong',nql:'tong'}[g||''],tb=document.querySelector('#secTabs button[data-t='+tab+']');if(tb)tb.click();var sc=$('secCard');if(g&&!sc.classList.contains('min'))$('secMin').click();if(!g&&sc.classList.contains('min'))$('secMin').click();if(g)soloFit();BM.cache={};render();}
document.querySelectorAll('#solo button').forEach(function(b){b.onclick=function(){setSolo(b.dataset.g);};});
function spinLoop(){if(BM.spr)return;var tick=function(){BM.spr=null;if(!$('spin').checked||!$('v-antoan').classList.contains('on')){T3.ct.autoRotate=false;return;}T3.ct.autoRotate=true;T3.ct.autoRotateSpeed=0.8;T3.ct.update();render();BM.spr=requestAnimationFrame(tick);};BM.spr=requestAnimationFrame(tick);}
$('spin').onchange=function(){if(T3.ct)spinLoop();};

/* ===== Trình chiếu: thời điểm trong ngày, chụp ảnh 4K, lưới camera mô phỏng ===== */
var TOD={k:'ngay',P:{
  sang:{sky:['#7fa3cc','#f1c9a6','#fde6cc'],fog:0xf0dcc8,hs:0xffe2c6,hg:0x5d5446,hi:0.85,sc:0xffc48a,si:1.25,sp:[650,-150,170],clk:'06:10'},
  ngay:{sky:['#8fb5d9','#cddff0','#eef2f4'],fog:0xe8eef2,hs:0xe6f0fa,hg:0x6b5f4c,hi:1.05,sc:0xfff4e2,si:1.45,sp:[-450,-650,520],clk:'10:30'},
  chieu:{sky:['#5a73a6','#ef9f6f','#ffd39d'],fog:0xf3c9a0,hs:0xffd2b0,hg:0x4f4538,hi:0.8,sc:0xff9a55,si:1.3,sp:[-700,120,150],clk:'17:45'},
  dem:{sky:['#04070d','#0b1530','#1c2944'],fog:0x0d1528,hs:0x2b3d66,hg:0x0a0c10,hi:0.32,sc:0x9fb4ff,si:0.3,sp:[300,-400,600],clk:'21:00'}},lamps:null};
function lampSprites(){if(TOD.lamps||!T3.rv||!window.THREE)return;var THREE=window.THREE,cv=document.createElement('canvas');cv.width=cv.height=64;var x=cv.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,236,180,1)');g.addColorStop(0.25,'rgba(255,200,120,.55)');g.addColorStop(1,'rgba(255,170,80,0)');x.fillStyle=g;x.fillRect(0,0,64,64);
  var tex=new THREE.CanvasTexture(cv),mat=new THREE.SpriteMaterial({map:tex,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,fog:false}),C={};
  (T3.rvd||[]).forEach(function(r){if(!/Kinh den|Vo den/.test(r.m.m))return;var p=r.p;for(var i=0;i<p.length;i+=3){var k=Math.round(p[i]/2.5)+'|'+Math.round(p[i+1]/2.5),c=C[k]||(C[k]={x:0,y:0,z:-1e9,n:0});c.x+=p[i];c.y+=p[i+1];c.n++;if(p[i+2]>c.z)c.z=p[i+2];}});
  TOD.lamps=[new THREE.Group(),new THREE.Group()];Object.keys(C).forEach(function(k){var c=C[k];[0,1].forEach(function(j){var s=new THREE.Sprite(mat);s.position.set(c.x/c.n,c.y/c.n,c.z+0.3);s.scale.set(9,9,1);TOD.lamps[j].add(s);});});
  T3.rv.add(TOD.lamps[0]);T3.rvb.add(TOD.lamps[1]);TOD.lamps.forEach(function(g){g.visible=false;});}
function setTOD(k){var THREE=window.THREE,P=TOD.P[k];if(!P||!T3.sc)return;TOD.k=k;document.querySelectorAll('#tod button').forEach(function(b){b.classList.toggle('on',b.dataset.t===k);});
  T3.sc.background=skyTex(THREE,P.sky);T3.sc.fog.color.setHex(P.fog);T3.hl.color.setHex(P.hs);T3.hl.groundColor.setHex(P.hg);T3.hl.intensity=P.hi;T3.dl.color.setHex(P.sc);T3.dl.intensity=P.si;T3.dl.position.set(P.sp[0],P.sp[1],P.sp[2]);
  if(BM.fmat)BM.fmat.color.setHex({sang:0xf2dcc8,ngay:0xffffff,chieu:0xf0c8a0,dem:0x3a4a66}[k]);
  lampSprites();if(TOD.lamps)TOD.lamps.forEach(function(g){g.visible=k==='dem';});
  [T3.rv,T3.rvb].forEach(function(G){if(G)G.children.forEach(function(me){var m=me.userData.rv;if(m&&/Kinh den/.test(m.m)&&me.material.emissive){me.material.emissive.setHex(k==='dem'?0xffcf70:0x000000);}});});
  render();}
document.querySelectorAll('#tod button').forEach(function(b){b.onclick=function(){setTOD(b.dataset.t);};});
/* chụp ảnh 4K: vẽ lại góc nhìn hiện tại ở 3840×2160, thêm dòng chú thích, tải về PNG */
function snap4k(){if(!T3.r)return;var r=T3.r,c=r.domElement,cam=T3.cam,W=3840,H=2160,pr=r.getPixelRatio(),a0=cam.aspect;
  r.setPixelRatio(1);r.setSize(W,H,false);cam.clearViewOffset();cam.aspect=W/H;cam.updateProjectionMatrix();r.render(T3.sc,cam);
  var o=document.createElement('canvas');o.width=W;o.height=H;var x=o.getContext('2d');x.drawImage(c,0,0,W,H);
  var cap=(C.name_en||'Digital Twin')+' v'+(C.ver||'')+' · '+(T3.mode==='bim'?'Mô hình BIM':'Địa hình UAV + công trình')+' · mực nước hồ '+sgn(S.wz||LV.MNDBT)+' m · '+$('tod').querySelector('.on').textContent+' · '+new Date().toLocaleDateString('vi-VN');
  x.font='600 40px system-ui,Segoe UI,sans-serif';var tw=x.measureText(cap).width;x.fillStyle='rgba(10,16,24,.55)';x.fillRect(36,H-96,tw+48,64);x.fillStyle='#fff';x.fillText(cap,60,H-50);
  r.setPixelRatio(pr);cam.aspect=a0;resize3D();
  o.toBlob(function(bl){var u=URL.createObjectURL(bl),l=document.createElement('a');l.href=u;l.download='HoaTrung-Twin_'+(T3.mode==='bim'?'BIM':'DiaHinh')+'_'+TOD.k+'_'+new Date().toISOString().slice(0,16).replace(/[:T]/g,'-')+'.png';document.body.appendChild(l);l.click();setTimeout(function(){URL.revokeObjectURL(u);l.remove();},1500);},'image/png');}
$('snap4k').onclick=snap4k;
/* lưới camera: 9 góc nhìn cố định quanh cụm đầu mối, vẽ chung một khung WebGL bằng viewport/scissor */
var CG={on:false,n:3,pg:0,cams:null,raf:0,last:0};
function cgCams(){var THREE=window.THREE,e=1,gz=function(x,y,d){var a=window.Z23W?gzH(x,y):NaN,b=demZ(x,y),z=Math.max(a===a?a:-1e9,b===b?b:-1e9);return z>-1e8?z:d;},T=V.tran,ax=[T.p1[0]-T.p0[0],T.p1[1]-T.p0[1]],L=Math.hypot(ax[0],ax[1]);ax=[ax[0]/L,ax[1]/L];var nt=[-ax[1],ax[0]],p0=T.p0,A=V.axis,a0=A[0],a1=A[A.length-1],da=[a1[0]-a0[0],a1[1]-a0[1]],La=Math.hypot(da[0],da[1]);da=[da[0]/La,da[1]/La];var nd=[da[1],-da[0]],am=A[Math.floor(A.length*0.45)],a8=A[Math.floor(A.length*0.86)],cg=V.revit.cong_ax,K=window.Z23W?kenhHD():null;
  var nq=null;if(T3.rv){var bx=new THREE.Box3();T3.rv.children.forEach(function(me){if(me.userData.rv&&me.userData.rv.g==='nql')bx.expandByObject(me);});if(!bx.isEmpty()){var c=bx.getCenter(new THREE.Vector3());nq=[c.x,c.y,T3.mode==='bim'?c.z:c.z/T3.ex];}}
  var P=function(x,y,z){return [x,y,z];},L_=[
   ['C1','Đỉnh đập — nhìn về tràn',P(a8[0]-nd[0]*4,a8[1]-nd[1]*4,LV.dinh+9),P(p0[0]+ax[0]*40,p0[1]+ax[1]*40,40)],
   ['C2','Ngưỡng tràn — nhìn xuống dốc nước',P(p0[0]+ax[0]*18,p0[1]+ax[1]*18,LV.nguong+9),P(p0[0]+ax[0]*120,p0[1]+ax[1]*120,30)],
   ['C3','Dốc nước và mũi phun (bờ phải)',P(p0[0]+ax[0]*112-nt[0]*32,p0[1]+ax[1]*112-nt[1]*32,gz(p0[0]+ax[0]*112-nt[0]*32,p0[1]+ax[1]*112-nt[1]*32,34)+12),P(p0[0]+ax[0]*150,p0[1]+ax[1]*150,29)],
   ['C4','Kênh hạ lưu tràn',K?P(K.S[0].x-ax[0]*6,K.S[0].y-ax[1]*6,K.S[0].zb+11):P(p0[0]+ax[0]*190,p0[1]+ax[1]*190,38),K?P(K.S[16].x,K.S[16].y,K.S[16].zb+1):P(p0[0]+ax[0]*300,p0[1]+ax[1]*300,24)],
   ['C5','Tháp van và cầu công tác',P(cg[0][0]-nd[0]*38+da[0]*22,cg[0][1]-nd[1]*38+da[1]*22,LV.dinh+3),P(cg[0][0],cg[0][1],41)],
   ['C6','Mái hạ lưu — từ chân đập',P(am[0]+nd[0]*95,am[1]+nd[1]*95,gz(am[0]+nd[0]*95,am[1]+nd[1]*95,26)+8),P(am[0]+nd[0]*10,am[1]+nd[1]*10,38)],
   ['C7','Nhà quản lý',nq?P(nq[0]+42,nq[1]-48,nq[2]+16):P(80,-50,58),nq?P(nq[0],nq[1],nq[2]-2):P(80,-46,38)],
   ['C8','Toàn cảnh lòng hồ (trên đồi vai phải)',P(a8[0]+nd[0]*30,a8[1]+nd[1]*30,96),P(-650,250,36)],
   ['C9','Cửa ra cống lấy nước',P(cg[1][0]+nd[0]*26+da[0]*6,cg[1][1]+nd[1]*26+da[1]*6,gz(cg[1][0]+nd[0]*26,cg[1][1]+nd[1]*26,27)+9),P(cg[1][0],cg[1][1],26)]];
  return L_.map(function(q){var c=new THREE.PerspectiveCamera(55,1.6,1,20000);c.up.set(0,0,1);c.position.set(q[2][0],q[2][1],q[2][2]*e);c.lookAt(q[3][0],q[3][1],q[3][2]*e);return {id:q[0],nm:q[1],cam:c};});}
function cgSize(){var cv=$('cgCv'),w=cv.clientWidth,h=cv.clientHeight,d=Math.min(2,window.devicePixelRatio||1);cv.width=w*d;cv.height=h*d;T3.r.setPixelRatio(1);T3.r.setSize(cv.width,cv.height,false);}
function cgDraw(now){if(!CG.on)return;CG.raf=requestAnimationFrame(cgDraw);if(now-CG.last<160)return;CG.last=now;var r=T3.r,cv=$('cgCv'),W=cv.width,H=cv.height,n=CG.n,per=n*n,pages=Math.ceil(CG.cams.length/per);CG.pg=Math.min(CG.pg,pages-1);$('cgPg').textContent=(CG.pg+1)+'/'+pages;
  var g=4,cw=(W-g*(n+1))/n,ch=(H-g*(n+1))/n;r.setScissorTest(true);r.setClearColor(0x05080c,1);r.setViewport(0,0,W,H);r.setScissor(0,0,W,H);r.clear();
  var list=CG.cams.slice(CG.pg*per,CG.pg*per+per);list.forEach(function(c,i){var cx=g+(i%n)*(cw+g),cy=g+Math.floor(i/n)*(ch+g),vy=H-cy-ch;c.cam.aspect=cw/ch;c.cam.updateProjectionMatrix();r.setViewport(cx,vy,cw,ch);r.setScissor(cx,vy,cw,ch);r.render(T3.sc,c.cam);});
  r.setScissorTest(false);var x=cv.getContext('2d');x.drawImage(r.domElement,0,0,W,H);var fs=Math.max(11,Math.round(H/58)),t=TOD.P[TOD.k].clk;x.font='600 '+fs+'px ui-monospace,Consolas,monospace';
  list.forEach(function(c,i){var cx=g+(i%n)*(cw+g),cy=g+Math.floor(i/n)*(ch+g);x.fillStyle='rgba(0,0,0,.45)';x.fillRect(cx,cy,cw,fs*1.7);x.fillStyle='#fff';x.fillText(c.id+'   '+t,cx+8,cy+fs*1.2);x.font='600 '+fs+'px system-ui,sans-serif';x.fillText('MN hồ '+sgn(S.wz||LV.MNDBT)+' m',cx+8+fs*7,cy+fs*1.2);x.font='600 '+fs+'px ui-monospace,Consolas,monospace';
    x.fillStyle=(Math.floor(now/600)%2)?'#ff4d4d':'rgba(255,77,77,.35)';x.fillText('● REC',cx+cw-fs*4.2,cy+fs*1.2);
    x.font=Math.round(fs*0.92)+'px system-ui,sans-serif';var w1=x.measureText(c.nm).width;x.fillStyle='rgba(0,0,0,.5)';x.fillRect(cx+6,cy+ch-fs*1.9,w1+14,fs*1.5);x.fillStyle='#fff';x.fillText(c.nm,cx+13,cy+ch-fs*0.8);
    var mp='MÔ PHỎNG',w2=x.measureText(mp).width;x.fillStyle='rgba(179,38,30,.85)';x.fillRect(cx+cw-w2-20,cy+ch-fs*1.9,w2+14,fs*1.5);x.fillStyle='#fff';x.fillText(mp,cx+cw-w2-13,cy+ch-fs*0.8);x.font='600 '+fs+'px ui-monospace,Consolas,monospace';});}
function cgOpen(){if(!T3.r)return;CG.ex=T3.ex;if(T3.dia&&T3.ex!==1){T3.dia.scale.z=1;}CG.cams=cgCams();CG.on=true;$('cgModal').hidden=false;cgSize();CG.last=0;cancelAnimationFrame(CG.raf);CG.raf=requestAnimationFrame(cgDraw);$('cgClose').focus();}
function cgClose(){CG.on=false;if(T3.dia&&CG.ex)T3.dia.scale.z=CG.ex;cancelAnimationFrame(CG.raf);$('cgModal').hidden=true;T3.r.setClearColor(0x000000,0);T3.r.setPixelRatio(window.devicePixelRatio||1);resize3D();render();$('cgOpen').focus();}
$('cgOpen').onclick=cgOpen;$('cgClose').onclick=cgClose;$('cgPrev').onclick=function(){CG.pg=Math.max(0,CG.pg-1);CG.last=0;};$('cgNext').onclick=function(){CG.pg++;CG.last=0;};
document.querySelectorAll('#cgModal [data-g]').forEach(function(b){b.onclick=function(){CG.n=+b.dataset.g;CG.pg=0;CG.last=0;document.querySelectorAll('#cgModal [data-g]').forEach(function(q){q.classList.toggle('on',q===b);});};});
window.addEventListener('resize',function(){if(CG.on)cgSize();});document.addEventListener('keydown',function(e){if(e.key==='Escape'&&CG.on)cgClose();});

window.HTtest={T3:T3,render:render,secLine:secLine,drawSec:drawSec,BM:BM};
document.querySelectorAll('#ctSeg button').forEach(function(b){b.onclick=function(){show(b.dataset.c);};});$('sbMt').onclick=function(){$('mtOpen').click();};
(function(){var g=$('gpMin');if(g)g.onclick=function(){var m=document.querySelector('#v-webgis .gpanel').classList.toggle('min');g.textContent=m?'+':'−';g.setAttribute('aria-expanded',String(!m));};})();
var h=(location.hash||'').slice(1);if(h==='congtrinh')h='antoan';if(['antoan','webgis','dulieu'].indexOf(h)>=0)show(h);
}
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c];});}
/* ---------- Địa hình UAV + đo sâu (chế độ chỉ địa hình) ---------- */
function gunzip(s){return new Response(new Blob([b64d(s)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(function(b){return new Uint8Array(b);});}
function decodeTerrain(TR){
  return Promise.all([gunzip(TR.z),gunzip(TR.src),TR.ho?gunzip(TR.ho):Promise.resolve(null)]).then(function(a){var HB=a[2];var b=a[0],nx=TR.nx,ny=TR.ny,N=nx*ny,Z=new Float32Array(N);
    for(var r=0;r<ny;r++){var acc=0;for(var c=0;c<nx;c++){var i=r*nx+c,d=b[i]|(b[N+i]<<8);if(d>32767)d-=65536;acc=(acc+d)&65535;Z[i]=acc?(acc-1)/100+10:NaN;}}
    var HO=new Uint8Array(N);for(var i=0;i<N;i++)HO[i]=HB?(HB[i>>3]>>(7-(i&7)))&1:1;return {Z:Z,S:a[1],HO:HO};});}
function terrain3D(TR,host,panel,opt){opt=opt||{};var K=opt.keep||{};
  var THREE=window.THREE,nx=TR.nx,ny=TR.ny,N=nx*ny,dx=TR.dx,RF=opt.ref||TR,Ec=RF.E0+(RF.nx-1)*RF.dx/2,Nc=RF.N0-(RF.ny-1)*RF.dx/2;
  var vnf=function(x,n){return x.toFixed(n).replace('.',',');};
  var st=Object.assign({ex:1,col:'anh',ctr:5,step:2,wl:TR.wl_bay!=null?TR.wl_bay:36.5,water:true},K.st||{}),G={};
  var on=function(a,b){return String(a)===String(b)?' on':'';};
  panel.innerHTML=(opt.list&&opt.list.length>1?'<div class="seg" id="tYr">'+opt.list.map(function(t,i){return '<button class="btn sm'+(i===opt.idx?' on':'')+'" data-i="'+i+'">'+esc(t.ten)+'</button>';}).join('')+'</div>':'')+'<h2>'+esc(TR.ten)+'</h2>'+
   '<div id="tStat" class="empty">Đang giải nén địa hình…</div><div id="tBody" hidden>'+
   '<h3>Mực nước hồ</h3><div style="display:flex;align-items:baseline;justify-content:space-between"><b class="num" id="tWl" style="font-size:26px;color:var(--acc)"></b>'+(TR.wl_bay!=null?'<button class="btn sm" id="tWlb" title="Mực nước đọc từ mép nước trên dữ liệu bay">Lúc bay ≈ '+vnf(TR.wl_bay,2)+'</button>':'')+'</div>'+
   '<input type="range" id="tWz" step="0.05" aria-label="Mực nước hồ"><label class="f"><input type="checkbox" id="tWon"'+(st.water?' checked':'')+'> Hiện mặt nước</label>'+
   '<div class="res"><div><span class="note">Diện tích mặt hồ F</span><b class="num" id="tF"></b></div><div><span class="note">Dung tích W</span><b class="num" id="tW"></b></div></div>'+
   '<h3>Hiển thị</h3><div class="f"><span class="note">Lớp màu</span><div class="seg" id="tCol"><button class="btn sm'+on(st.col,'anh')+'" data-v="anh">Ảnh màu</button><button class="btn sm'+on(st.col,'cao')+'" data-v="cao">Cao độ</button></div></div>'+
   '<div class="f"><span class="note">Đường đồng mức</span><div class="seg" id="tCtr"><button class="btn sm'+on(st.ctr,0)+'" data-v="0">Tắt</button><button class="btn sm'+on(st.ctr,1)+'" data-v="1">1 m</button><button class="btn sm'+on(st.ctr,5)+'" data-v="5">5 m</button></div></div>'+
   '<label class="f"><span>Phóng đại đứng <b class="num" id="tExv">×'+vnf(st.ex,1)+'</b></span><input type="range" id="tEx" min="1" max="4" step="0.5" value="'+st.ex+'"></label>'+
   '<div class="f"><span class="note">Độ chi tiết lưới</span><div class="seg" id="tStep"><button class="btn sm'+on(st.step,1)+'" data-v="1">'+vnf(dx,dx<1?1:0)+' m</button><button class="btn sm'+on(st.step,2)+'" data-v="2">'+vnf(dx*2,dx<1?1:0)+' m</button></div></div>'+
   '<h3>Điểm chọn</h3><div id="tPick" class="note" style="display:block">Nhấp lên địa hình để đọc cao độ.</div>'+
   '<p class="note" style="display:block;font-size:11.5px">Mặt nước giữ trong lòng hồ đến cao trình +'+vnf(TR.cao_trinh_tran,2)+' m; vượt mức này nước tràn ra ngoài hồ.</p><details style="margin-top:8px"><summary>Nguồn dữ liệu</summary><table style="font-size:12px">'+TR.nguon.map(function(s){return '<tr><td>'+esc(s.k)+'</td><td>'+(s.f?'<b>'+esc(s.f)+'</b><br>':'')+esc(s.ghi)+'</td></tr>';}).join('')+'</table></details></div>';
  var W=host.clientWidth,H=host.clientHeight,r=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});r.setPixelRatio(window.devicePixelRatio||1);r.setSize(W,H);r.outputColorSpace=THREE.SRGBColorSpace;host.insertBefore(r.domElement,host.firstChild);host.style.background='#93a5b1';
  var sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(40,W/H,5,40000);cam.up.set(0,0,1);if(K.cam)cam.position.fromArray(K.cam);else cam.position.set(1150,-3500,2350);
  sc.add(new THREE.HemisphereLight(0xffffff,0x8a8f80,1.6));var sun=new THREE.DirectionalLight(0xffffff,1.4);sun.position.set(-1500,1200,2500);sc.add(sun);
  var grp=new THREE.Group();grp.scale.z=st.ex;sc.add(grp);var ct=new window.OrbitControls(cam,r.domElement);var cx=TR.E0+(nx-1)*dx/2-Ec,cy=TR.N0-(ny-1)*dx/2-Nc,DD=Math.max(nx,ny)*dx;if(K.tgt)ct.target.fromArray(K.tgt);else{ct.target.set(cx,cy,40);cam.position.set(cx+0.37*DD,cy-1.1*DD,40+0.72*DD);}ct.maxPolarAngle=Math.PI*0.49;ct.update();
  var render=function(){r.render(sc,cam);};ct.addEventListener('change',render);
  var hud=$('hud3');hud.hidden=false;hud.textContent='Kéo để xoay · cuộn để phóng · rê chuột để xem cao độ · nhấp để ghim điểm';
  document.querySelectorAll('#tYr button').forEach(function(b){b.onclick=function(){if(+b.dataset.i!==opt.idx&&opt.onYear)opt.onYear(+b.dataset.i);};});
  G.state=function(){return {st:Object.assign({},st),cam:cam.position.toArray(),tgt:ct.target.toArray()};};
  G.dispose=function(){G.dead=true;if(G.cutCleanup)G.cutCleanup();ct.dispose();sc.traverse(function(o){if(o.geometry)o.geometry.dispose();if(o.material){if(o.material.map)o.material.map.dispose();o.material.dispose();}});r.dispose();if(r.domElement.parentNode)r.domElement.parentNode.removeChild(r.domElement);$('xyz3').hidden=true;};
  G.render=render;G.resize=function(){var W=host.clientWidth,H=host.clientHeight;if(!W||!H)return;cam.aspect=W/H;cam.updateProjectionMatrix();r.setSize(W,H);render();};
  decodeTerrain(TR).then(function(D){if(G.dead)return;
    var Z=D.Z,S=D.S,HO=D.HO;G.Z=Z;
    /* chiếu sáng nền (hillshade) */
    var HS=new Float32Array(N),az=315*Math.PI/180,al=45*Math.PI/180,lx=Math.sin(az)*Math.cos(al),ly=Math.cos(az)*Math.cos(al),lz=Math.sin(al);
    for(var rr=1;rr<ny-1;rr++)for(var c=1;c<nx-1;c++){var i=rr*nx+c,a=Z[i-1],b=Z[i+1],u=Z[i-nx],d=Z[i+nx];if(a!==a||b!==b||u!==u||d!==d){HS[i]=0.8;continue;}
      var gx=(b-a)/(2*dx),gy=(u-d)/(2*dx),n=Math.sqrt(gx*gx+gy*gy+1);HS[i]=Math.max(0,(-gx*lx-gy*ly+lz)/n);}
    /* điểm sâu nhất của lòng hồ để loang mặt nước */
    var seed=-1;for(i=0;i<N;i++)if(S[i]===1&&(seed<0||Z[i]<Z[seed]))seed=i;var noB=seed<0;if(noB)for(i=0;i<N;i++)if(HO[i]&&Z[i]===Z[i]&&(seed<0||Z[i]<Z[seed]))seed=i;G.seed=seed;
    var zlo=Math.floor(Z[seed]*2)/2+0.5;
    var img=new Image();img.onload=function(){
      var cv0=document.createElement('canvas');cv0.width=nx;cv0.height=ny;var g0=cv0.getContext('2d');g0.drawImage(img,0,0);var RGB=g0.getImageData(0,0,nx,ny).data;
      var tex=document.createElement('canvas');tex.width=nx;tex.height=ny;var tg=tex.getContext('2d'),tim=tg.createImageData(nx,ny),P=tim.data;
      var ramp=function(z,s){for(var k=1;k<s.length;k++)if(z<=s[k][0]){var t=(z-s[k-1][0])/(s[k][0]-s[k-1][0]),A=s[k-1][1],B=s[k][1];return [A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,A[2]+(B[2]-A[2])*t];}return s[s.length-1][1];};
      var HY=[[-1e9,[70,92,96]],[22,[84,104,98]],[30,[64,140,80]],[40,[120,176,92]],[55,[200,206,118]],[70,[214,170,96]],[90,[170,116,74]],[115,[150,140,130]],[150,[236,234,230]],[1e9,[250,250,250]]];
      var BL=function(z){var t=Math.max(0,Math.min(1,(z-Z[seed])/((TR.wl_bay!=null?TR.wl_bay:st.wl)-Z[seed])));return [96+(158-96)*t,86+(142-86)*t,70+(112-70)*t];};
      function paint(){var iv=+st.ctr;
        for(var i=0;i<N;i++){var z=Z[i],o=i*4;if(z!==z){P[o+3]=0;continue;}var s=S[i],h=HS[i],k;
          var wet=s===1||(s===2&&z<TR.wl_bay);
          if(st.col==='anh'&&s===0){k=[RGB[o],RGB[o+1],RGB[o+2]];}
          else if(wet&&st.col==='anh'){k=BL(z);var m=0.62+0.5*h;k=[k[0]*m,k[1]*m,k[2]*m];}
          else{k=ramp(z,HY);var m2=0.5+0.6*h;k=[k[0]*m2,k[1]*m2,k[2]*m2];}
          if(iv){var c=i%nx,q=Math.floor(z/iv),e=c<nx-1?Z[i+1]:z,f=i+nx<N?Z[i+nx]:z;if((e===e&&Math.floor(e/iv)!==q)||(f===f&&Math.floor(f/iv)!==q)){var lz=Math.floor(Math.max(z,e===e?e:z,f===f?f:z)/iv)*iv,w=Math.round(lz)%(iv*5)===0?0.42:0.68;k=[k[0]*w,k[1]*w,k[2]*w];}}
          P[o]=k[0];P[o+1]=k[1];P[o+2]=k[2];P[o+3]=255;}
        tg.putImageData(tim,0,0);if(G.tex)G.tex.needsUpdate=true;}
      paint();G.tex=new THREE.CanvasTexture(tex);G.tex.colorSpace=THREE.SRGBColorSpace;G.tex.anisotropy=r.capabilities.getMaxAnisotropy();
      G.mat=new THREE.MeshLambertMaterial({map:G.tex,side:THREE.DoubleSide});
      function build(){if(G.mesh){grp.remove(G.mesh);G.mesh.geometry.dispose();}var s=st.step,mx=Math.floor((nx-1)/s)+1,my=Math.floor((ny-1)/s)+1,M=mx*my;
        var pos=new Float32Array(M*3),uv=new Float32Array(M*2),ok=new Uint8Array(M),zf=TR.zmin;
        for(var j=0;j<my;j++)for(var c=0;c<mx;c++){var k=j*mx+c,i=j*s*nx+c*s,z=Z[i];ok[k]=z===z?1:0;pos[k*3]=TR.E0+c*s*dx-Ec;pos[k*3+1]=TR.N0-j*s*dx-Nc;pos[k*3+2]=z===z?z:zf;uv[k*2]=(c*s+0.5)/nx;uv[k*2+1]=1-(j*s+0.5)/ny;}
        var idx=[];for(j=0;j<my-1;j++)for(c=0;c<mx-1;c++){var a=j*mx+c,b=a+1,d=a+mx,e=d+1;if(ok[a]&&ok[d]&&ok[b])idx.push(a,d,b);if(ok[b]&&ok[d]&&ok[e])idx.push(b,d,e);}
        var geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));geo.setIndex(new THREE.BufferAttribute(new Uint32Array(idx),1));geo.computeVertexNormals();
        G.mesh=new THREE.Mesh(geo,G.mat);grp.add(G.mesh);render();}
      build();
      /* mặt nước: loang từ điểm sâu nhất trên các ô thấp hơn mực nước */
      var mcv=document.createElement('canvas');mcv.width=nx;mcv.height=ny;var mg=mcv.getContext('2d'),mim=mg.createImageData(nx,ny),MP=mim.data,mask=new Uint8Array(N),qq=new Int32Array(N);
      G.mtex=new THREE.CanvasTexture(mcv);G.mtex.colorSpace=THREE.SRGBColorSpace;
      var WS=[[0,[150,215,215,120]],[2,[95,185,205,160]],[5,[50,145,190,190]],[10,[25,95,160,215]],[15,[14,62,125,232]],[20,[8,38,92,242]]];
      var WC=function(d){if(d<=0)return WS[0][1];for(var k=1;k<WS.length;k++)if(d<=WS[k][0]){var t=(d-WS[k-1][0])/(WS[k][0]-WS[k-1][0]),A=WS[k-1][1],B=WS[k][1];return [A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,A[2]+(B[2]-A[2])*t,A[3]+(B[3]-A[3])*t];}return WS[WS.length-1][1];};
      
      var wmat=new THREE.MeshPhongMaterial({color:0xffffff,map:G.mtex,transparent:true,depthWrite:false,shininess:90,specular:0x6f8fa8,side:THREE.DoubleSide});
      G.wm=new THREE.Mesh(new THREE.PlaneGeometry(nx*dx,ny*dx),wmat);G.wm.position.set(TR.E0-dx/2+nx*dx/2-Ec,TR.N0+dx/2-ny*dx/2-Nc,0);grp.add(G.wm);
      function flood(){var z0=st.wl;mask.fill(0);var h=0,t=0,F=0,V=0;if(noB){for(var i0=0;i0<N;i0++){var zz=Z[i0];if(zz===zz&&zz<z0&&(HO[i0]||z0>TR.cao_trinh_tran)){mask[i0]=1;qq[t++]=i0;}}}else if(Z[seed]<z0){qq[t++]=seed;mask[seed]=1;}
        while(h<t){var i=qq[h++],c=i%nx;F++;V+=z0-Z[i];var nb=[c>0?i-1:-1,c<nx-1?i+1:-1,i-nx,i+nx];for(var k=0;k<4;k++){var q=nb[k];if(q<0||q>=N||mask[q])continue;var zq=Z[q];if(zq===zq&&zq<z0&&(HO[q]||z0>TR.cao_trinh_tran)){mask[q]=1;qq[t++]=q;}}}
        for(i=0;i<N;i++){var o=i*4;if(!mask[i]){MP[o+3]=0;continue;}var k=WC(z0-Z[i]);MP[o]=k[0];MP[o+1]=k[1];MP[o+2]=k[2];MP[o+3]=k[3];}mg.putImageData(mim,0,0);G.mtex.needsUpdate=true;
        G.wm.position.z=z0;G.wm.visible=st.water&&t>0;
        $('tWl').textContent=vnf(z0,2);$('tF').innerHTML=vnf(F*dx*dx/1e6,3)+' km²';$('tW').innerHTML=vnf(V*dx*dx/1e6,2)+' tr. m³';if(G.cut&&G.cut.refresh&&G.cutT0){clearTimeout(G.cutT0);}G.cutT0=setTimeout(function(){if(G.cut&&G.cut.refresh)G.cut.refresh();},120);render();}
      var wz=$('tWz');wz.min=0;wz.max=60;wz.value=st.wl;var tm=0;
      wz.oninput=function(){st.wl=+wz.value;clearTimeout(tm);$('tWl').textContent=vnf(st.wl,2);tm=setTimeout(flood,40);};
            if($('tWlb'))$('tWlb').onclick=function(){st.wl=TR.wl_bay;wz.value=st.wl;flood();};
      $('tWon').onchange=function(){st.water=this.checked;G.wm.visible=st.water;render();};
      var seg=function(id,fn){document.querySelectorAll('#'+id+' button').forEach(function(b){b.onclick=function(){document.querySelectorAll('#'+id+' button').forEach(function(q){q.classList.toggle('on',q===b);});fn(b.dataset.v);};});};
      seg('tCol',function(v){st.col=v;paint();render();});seg('tCtr',function(v){st.ctr=v;paint();render();});seg('tStep',function(v){st.step=+v;$('tStat').hidden=false;$('tStat').textContent='Đang dựng lưới…';setTimeout(function(){build();$('tStat').hidden=true;},20);});
      $('tEx').oninput=function(){st.ex=+this.value;$('tExv').textContent='×'+vnf(st.ex,1);grp.scale.z=st.ex;if(G.onEx)G.onEx();render();};
      flood();$('tStat').hidden=true;$('tBody').hidden=false;
      /* đọc điểm */
      var rc=new THREE.Raycaster(),mk=new THREE.Mesh(new THREE.SphereGeometry(6,12,8),new THREE.MeshBasicMaterial({color:0xe53935}));mk.visible=false;sc.add(mk);var down=null;
      r.domElement.addEventListener('pointerdown',function(e){down=[e.clientX,e.clientY];});
      r.domElement.addEventListener('pointerup',function(e){if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)return;if(G.cut&&G.cut.mode){G.cut.click(e);return;}var b=r.domElement.getBoundingClientRect();
        rc.setFromCamera(new THREE.Vector2((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1),cam);var h=rc.intersectObject(G.mesh)[0];if(!h)return;
        var x=h.point.x,y=h.point.y,E=x+Ec,Nn=y+Nc,c=Math.round((E-TR.E0)/dx),j=Math.round((TR.N0-Nn)/dx);if(c<0||j<0||c>=nx||j>=ny)return;var i=j*nx+c,z=Z[i];
        mk.position.set(x,y,(z===z?z:h.point.z/st.ex)*st.ex);mk.visible=true;
        var src=['UAV trên cạn','Đo sâu lòng hồ','Nội suy (khe trống)'][S[i]]||'—';
        $('tPick').innerHTML='<table style="font-size:12.5px"><tr><td>X (VN-2000)</td><td class="n num">'+vnf(Nn,2)+'</td></tr><tr><td>Y (VN-2000)</td><td class="n num">'+vnf(E,2)+'</td></tr><tr><td>Z</td><td class="n num"><b>'+(z===z?vnf(z,2)+' m':'—')+'</b></td></tr>'+
          '<tr><td>Nguồn</td><td>'+src+'</td></tr></table>';render();});
      /* rê chuột: dò tia trên lưới cao độ, hiện cao độ cạnh con trỏ */
      var hAt=function(x,y){var c=(x+Ec-TR.E0)/dx,j=(TR.N0-(y+Nc))/dx,c0=Math.floor(c),j0=Math.floor(j);if(c0<0||j0<0||c0>=nx-1||j0>=ny-1)return NaN;
        var i=j0*nx+c0,a=Z[i],b=Z[i+1],d=Z[i+nx],e=Z[i+nx+1];if(a!==a||b!==b||d!==d||e!==e){var q=Z[Math.round(j)*nx+Math.round(c)];return q;}var u=c-c0,v=j-j0;return a*(1-u)*(1-v)+b*u*(1-v)+d*(1-u)*v+e*u*v;};
      var tip=$('xyz3'),ray=new THREE.Raycaster(),hv=null,hraf=0;
      function probe(cx,cy){var b=r.domElement.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((cx-b.left)/b.width*2-1,-(cy-b.top)/b.height*2+1),cam);
        var o=ray.ray.origin,dv=ray.ray.direction,ex=st.ex,hz=function(t){var x=o.x+dv.x*t,y=o.y+dv.y*t,h=hAt(x,y);return h===h?o.z+dv.z*t-h*ex:1;};
        var T=Math.hypot(nx*dx,ny*dx)+cam.position.length()*1.2,step=dx*1.5,t0=0,f0=hz(0);
        for(var t=step;t<T;t+=step){var f=hz(t);if(f<=0&&f0>0){var lo=t0,hi=t;for(var k=0;k<20;k++){var m=(lo+hi)/2;if(hz(m)<=0)hi=m;else lo=m;}return [o.x+dv.x*hi,o.y+dv.y*hi];}t0=t;f0=f;if(dv.z>0&&o.z+dv.z*t>TR.zmax*ex+50)break;}return null;}
      function showTip(){hraf=0;if(!hv)return;var p=probe(hv[0],hv[1]);if(!p){tip.hidden=true;return;}var z=hAt(p[0],p[1]),E=p[0]+Ec,Nn=p[1]+Nc,c=Math.round((E-TR.E0)/dx),j=Math.round((TR.N0-Nn)/dx),i=j*nx+c;
        var src=['UAV','đo sâu','nội suy'][S[i]]||'',wet=mask[i]&&G.wm.visible;
        tip.innerHTML='X = '+vnf(Nn,2)+'<br>Y = '+vnf(E,2)+'<br>Z = <b>'+vnf(z,2)+' m</b>';
        var b=host.getBoundingClientRect(),x=hv[0]-b.left+14,y=hv[1]-b.top+14;tip.hidden=false;if(x+tip.offsetWidth>b.width-6)x=hv[0]-b.left-tip.offsetWidth-10;if(y+tip.offsetHeight>b.height-6)y=hv[1]-b.top-tip.offsetHeight-10;tip.style.left=x+'px';tip.style.top=y+'px';}
      r.domElement.addEventListener('pointermove',function(e){if(e.buttons){tip.hidden=true;hv=null;return;}if(G.cut&&G.cut.mode)G.cut.move(e.clientX,e.clientY);hv=[e.clientX,e.clientY];if(!hraf)hraf=requestAnimationFrame(showTip);});
      r.domElement.addEventListener('pointerleave',function(){hv=null;tip.hidden=true;});
      ct.addEventListener('start',function(){tip.hidden=true;});
      /* ---------- mặt cắt địa hình (kiểu Path Profile) ---------- */
      (function(){
        var CUT=G.cut={mode:false,A:null,B:null,P:null},TC=window._TZC=window._TZC||{};
        var COL={'2023':'#8e44ad','2025':'#e67e22','2026':'#c0392b','dap2026':'#1f6feb'};
        var getZ=function(T){if(T===TR)return Promise.resolve(Z);if(!TC[T.id])TC[T.id]=decodeTerrain(T).then(function(d){return d.Z;});return TC[T.id];};
        var zAt=function(T,ZZ,E,Nn){var c=(E-T.E0)/T.dx,j=(T.N0-Nn)/T.dx,c0=Math.floor(c),j0=Math.floor(j);if(c0<0||j0<0||c0>=T.nx-1||j0>=T.ny-1)return NaN;var i=j0*T.nx+c0,a=ZZ[i],b=ZZ[i+1],d=ZZ[i+T.nx],e=ZZ[i+T.nx+1],u=c-c0,v=j-j0;if(a!==a||b!==b||d!==d||e!==e)return ZZ[Math.round(j)*T.nx+Math.round(c)];return a*(1-u)*(1-v)+b*u*(1-v)+d*(1-u)*v+e*u*v;};
        /* nút trong khung điều khiển */
        var box=document.createElement('div');box.innerHTML='<h3>Mặt cắt địa hình</h3><div class="seg"><button class="btn sm" id="tCut">✂ Vẽ mặt cắt</button><button class="btn sm" id="tCutX" hidden>Xoá mặt cắt</button></div><div id="tCutN" style="font-size:12px;color:var(--mute);margin:-2px 0 6px"></div>';
        var pk=$('tPick');pk.parentNode.insertBefore(box,pk.previousElementSibling);
        /* khung biểu đồ */
        var pn=document.createElement('div');pn.id='cutPn';pn.hidden=true;pn.style.cssText='position:absolute;left:12px;right:12px;bottom:12px;height:40%;min-height:230px;z-index:7;background:var(--panel);border:1px solid var(--line);border-radius:10px;box-shadow:0 8px 28px rgba(0,0,0,.28);display:flex;flex-direction:column;padding:8px 12px 6px';
        pn.innerHTML='<div id="cutGrip" title="Kéo để đổi chiều cao" style="position:absolute;left:0;right:0;top:-5px;height:10px;cursor:ns-resize;display:flex;justify-content:center;align-items:center"><i style="width:46px;height:4px;border-radius:3px;background:var(--line)"></i></div><div id="cutHd" title="Kéo để di chuyển khung · nhấp đúp để đưa về chỗ cũ" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;cursor:move;user-select:none"><b style="font-size:14px">⠿ Mặt cắt địa hình</b><span id="cutLen" class="num" style="font-size:12px;color:var(--mute)"></span><span id="cutLeg" style="display:flex;gap:10px;flex-wrap:wrap;font-size:12px;margin-left:8px"></span><span style="flex:1"></span><button class="btn sm" id="cutRev" title="Đổi chiều A ↔ B">⇄ Đổi chiều</button><button class="btn sm" id="cutCsv">Xuất CSV</button><button class="btn sm" id="cutMax" title="Phóng to khung">⤢</button><button class="btn sm" id="cutMin" title="Thu gọn">▾</button><button class="btn sm" id="cutCl" title="Đóng mặt cắt">✕</button></div>'+
          '<div style="display:flex;justify-content:space-between;gap:18px;flex-wrap:wrap;font:12px ui-monospace,Consolas,monospace;margin:4px 0 2px"><span id="cutFrom"></span><span id="cutTo"></span></div><div style="position:relative;flex:1;min-height:0"><canvas id="cutCv" style="width:100%;height:100%;display:block;cursor:crosshair"></canvas><div id="cutZm" style="position:absolute;right:20px;top:14px;font-size:11px;color:var(--mute);pointer-events:none">Cuộn chuột để phóng · kéo để dịch · nhấp đúp để xem toàn tuyến</div><div id="cutTip" hidden style="position:absolute;pointer-events:none;background:rgba(18,28,40,.9);color:#fff;border-radius:6px;padding:4px 8px;font:12px/1.45 ui-monospace,Consolas,monospace;white-space:nowrap"></div></div>';
        host.appendChild(pn);
        var on3=new THREE.Group();grp.add(on3);
        var mkS=function(c){return new THREE.Mesh(new THREE.SphereGeometry(5,16,10),new THREE.MeshBasicMaterial({color:c,depthTest:false}));};
        var sA=mkS(0x18a058),sB=mkS(0xd03030),sH=mkS(0x00e5ff);sA.renderOrder=sB.renderOrder=sH.renderOrder=10;sA.visible=sB.visible=sH.visible=false;sc.add(sA,sB,sH);
        var line=null,rub=null;
        var wpos=function(E,Nn,z){return new THREE.Vector3(E-Ec,Nn-Nc,z*st.ex);};
        function drape(A,B,mat){var L=Math.hypot(B[0]-A[0],B[1]-A[1]),n=Math.max(2,Math.min(3000,Math.ceil(L/dx))),p=[];
          for(var k=0;k<=n;k++){var E=A[0]+(B[0]-A[0])*k/n,Nn=A[1]+(B[1]-A[1])*k/n,z=hAt(E-Ec,Nn-Nc);if(z===z)p.push(E-Ec,Nn-Nc,z+0.6);else if(p.length)p.push(NaN,NaN,NaN);}
          var segs=[],cur=[];for(k=0;k<p.length;k+=3){if(p[k]!==p[k]){if(cur.length>1)segs.push(cur);cur=[];}else cur.push(new THREE.Vector3(p[k],p[k+1],p[k+2]));}if(cur.length>1)segs.push(cur);
          var g=new THREE.Group();segs.forEach(function(s){var geo=new THREE.BufferGeometry().setFromPoints(s);var l=new THREE.Line(geo,mat);l.renderOrder=9;g.add(l);
            if(s.length>1){var tb=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(s),Math.min(1200,s.length*2),Math.max(0.6,dx*0.6),6,false);var m=new THREE.Mesh(tb,new THREE.MeshBasicMaterial({color:mat.color,depthTest:true}));g.add(m);}});
          return g;}
        var ymat=new THREE.LineBasicMaterial({color:0xffd400,depthTest:false});
        function clear3(){[line,rub].forEach(function(o){if(o){on3.remove(o);o.traverse(function(q){if(q.geometry)q.geometry.dispose();});}});line=rub=null;sA.visible=sB.visible=sH.visible=false;}
        function setMode(m){CUT.mode=m;$('tCut').classList.toggle('on',m);$('tCut').textContent=m?'Đang chọn… (Esc để huỷ)':'✂ Vẽ mặt cắt';r.domElement.style.cursor=m?'crosshair':'';$('tCutN').textContent=m?(CUT.A&&!CUT.B?'Bấm điểm cuối B.':'Bấm điểm đầu A trên địa hình.'):'';}
        function place(){clear3();if(!CUT.A)return;var zA=hAt(CUT.A[0]-Ec,CUT.A[1]-Nc);sA.position.copy(wpos(CUT.A[0],CUT.A[1],(zA===zA?zA:40)+1));sA.visible=true;
          if(CUT.B){var zB=hAt(CUT.B[0]-Ec,CUT.B[1]-Nc);sB.position.copy(wpos(CUT.B[0],CUT.B[1],(zB===zB?zB:40)+1));sB.visible=true;line=drape(CUT.A,CUT.B,ymat);on3.add(line);}render();}
        CUT.click=function(e){var p=probe(e.clientX,e.clientY);if(!p)return;var E=p[0]+Ec,Nn=p[1]+Nc;
          if(!CUT.A||CUT.B){CUT.A=[E,Nn];CUT.B=null;window._CUT=null;place();setMode(true);}
          else{CUT.B=[E,Nn];window._CUT={A:CUT.A,B:CUT.B};setMode(false);place();profile();}};
        CUT.move=function(cx,cy){if(!CUT.mode||!CUT.A||CUT.B)return;var p=probe(cx,cy);if(!p)return;if(rub){on3.remove(rub);rub.traverse(function(q){if(q.geometry)q.geometry.dispose();});}rub=drape(CUT.A,[p[0]+Ec,p[1]+Nc],new THREE.LineBasicMaterial({color:0xfff4a0,depthTest:false}));on3.add(rub);render();};
        $('tCut').onclick=function(){if(CUT.mode){setMode(false);if(!CUT.B){CUT.A=null;clear3();render();}return;}setMode(true);};
        $('tCutX').onclick=function(){CUT.A=CUT.B=null;window._CUT=null;clear3();pn.hidden=true;$('tCutX').hidden=true;render();};
        document.addEventListener('keydown',function(e){if(e.key==='Escape'&&CUT.mode&&!G.dead){setMode(false);if(!CUT.B){CUT.A=null;clear3();render();}}});
        $('cutCl').onclick=function(){$('tCutX').onclick();};
        var PH=null;try{PH=+localStorage.getItem('dtCutH')||null;}catch(e){}var setH=function(h){var mx=host.clientHeight-24;h=Math.max(170,Math.min(mx,h));PH=h;pn.style.height=h+'px';try{localStorage.setItem('dtCutH',Math.round(h));}catch(e){}draw();};if(PH)pn.style.height=PH+'px';
        $('cutMin').onclick=function(){var m=pn.dataset.min!=='1';pn.dataset.min=m?'1':'0';pn.style.height=m?'auto':(PH?PH+'px':'40%');pn.style.minHeight=m?'0':'170px';pn.lastElementChild.style.display=m?'none':'';pn.children[2].style.display=m?'none':'';this.textContent=m?'▴':'▾';if(!m)draw();};
        $('cutMax').onclick=function(){if(pn.dataset.min==='1')$('cutMin').onclick();var big=pn.dataset.max!=='1';pn.dataset.max=big?'1':'0';if(big){pn.dataset.prev=pn.style.height;pn.style.height=(host.clientHeight-24)+'px';}else pn.style.height=pn.dataset.prev||'40%';this.textContent=big?'⤡':'⤢';this.title=big?'Thu nhỏ khung':'Phóng to khung';draw();};
        (function(){var hd=$('cutHd');var reset=function(){pn.style.left='12px';pn.style.right='12px';pn.style.bottom='12px';pn.style.width='';pn.style.top='';};hd.addEventListener('pointerdown',function(e){if(e.button!==0||e.target.closest('button,input,label,a'))return;e.preventDefault();hd.setPointerCapture(e.pointerId);var hr=host.getBoundingClientRect(),pr=pn.getBoundingClientRect(),dx=e.clientX-pr.left,dy=e.clientY-pr.top,w=pr.width,h=pr.height;pn.style.width=w+'px';pn.style.right='auto';var mv=function(ev){var x=Math.max(0,Math.min(hr.width-w,ev.clientX-hr.left-dx)),y=Math.max(0,Math.min(hr.height-h,ev.clientY-hr.top-dy));pn.style.left=x+'px';pn.style.bottom=(hr.height-y-h)+'px';},up=function(){hd.removeEventListener('pointermove',mv);hd.removeEventListener('pointerup',up);};hd.addEventListener('pointermove',mv);hd.addEventListener('pointerup',up);});hd.addEventListener('dblclick',function(e){if(e.target.closest('button,input,label'))return;reset();draw();});var om=$('cutMax').onclick;$('cutMax').onclick=function(){if(pn.dataset.max!=='1')reset();om.call(this);};window.addEventListener('resize',function(){var hr=host.getBoundingClientRect(),pr=pn.getBoundingClientRect();if(pn.style.right==='auto'&&(pr.right>hr.right||pr.top<hr.top))reset();});})();
        (function(){var gp=$('cutGrip');gp.addEventListener('pointerdown',function(e){e.preventDefault();gp.setPointerCapture(e.pointerId);var y0=e.clientY,h0=pn.getBoundingClientRect().height;pn.dataset.max='0';$('cutMax').textContent='⤢';
          var mv=function(ev){setH(h0+(y0-ev.clientY));},up=function(){gp.removeEventListener('pointermove',mv);gp.removeEventListener('pointerup',up);};gp.addEventListener('pointermove',mv);gp.addEventListener('pointerup',up);});
          gp.addEventListener('dblclick',function(){setH(host.clientHeight*0.4);});})();
        $('cutRev').onclick=function(){if(!CUT.B)return;var t=CUT.A;CUT.A=CUT.B;CUT.B=t;window._CUT={A:CUT.A,B:CUT.B};place();profile();};
        /* lấy mẫu và vẽ */
        var PR=null,hide={},V0=0,V1=0;
        function profile(){var A=CUT.A,B=CUT.B,L=Math.hypot(B[0]-A[0],B[1]-A[1]),n=Math.max(2,Math.min(4000,Math.ceil(L/(dx<1?dx:dx/2))));
          var list=(opt.list||[TR]);Promise.all(list.map(getZ)).then(function(Zs){if(G.dead)return;var S=[];list.forEach(function(T,ti){var ZZ=Zs[ti],z=new Float32Array(n+1),has=0;
              for(var k=0;k<=n;k++){var E=A[0]+(B[0]-A[0])*k/n,Nn=A[1]+(B[1]-A[1])*k/n;z[k]=zAt(T,ZZ,E,Nn);if(z[k]===z[k])has++;}
              if(has>1)S.push({T:T,z:z,cur:T===TR,col:T===TR?'#2f7d32':(COL[T.id]||'#555')});});
            S.sort(function(a,b){return a.cur-b.cur;});
            var wet=new Uint8Array(n+1);for(var k=0;k<=n;k++){var E=A[0]+(B[0]-A[0])*k/n,Nn=A[1]+(B[1]-A[1])*k/n,c=Math.round((E-TR.E0)/dx),j=Math.round((TR.N0-Nn)/dx);if(c>=0&&j>=0&&c<nx&&j<ny)wet[k]=mask[j*nx+c];}
            PR={A:A,B:B,L:L,n:n,S:S,wet:wet};if(!(V1>V0)||V1>n||G.cutKeepV!==A+'|'+B){V0=0;V1=n;}G.cutKeepV=A+'|'+B;pn.hidden=false;$('tCutX').hidden=false;
            $('cutFrom').textContent='A: X '+vnf(A[1],2)+'  Y '+vnf(A[0],2);$('cutTo').textContent='B: X '+vnf(B[1],2)+'  Y '+vnf(B[0],2);$('cutLen').textContent='Dài '+vnf(L,1)+' m';
            $('cutLeg').innerHTML=S.slice().reverse().map(function(s){return '<label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer"><input type="checkbox" data-id="'+esc(s.T.id)+'"'+(hide[s.T.id]?'':' checked')+'><i style="width:14px;height:3px;background:'+s.col+';display:inline-block"></i>'+esc(s.T.ten)+(s.cur?' (đang xem)':'')+'</label>';}).join('')+(st.water?'<span style="display:inline-flex;align-items:center;gap:4px"><i style="width:14px;height:8px;background:rgba(42,116,168,.45);border-top:2px solid #2a74a8;display:inline-block"></i>Mực nước '+vnf(st.wl,2)+' m</span>':'');
            $('cutLeg').querySelectorAll('input').forEach(function(c){c.onchange=function(){hide[c.dataset.id]=!c.checked;draw();};});
            draw();});}
        CUT.refresh=function(){if(PR)profile();};
        var cv=$('cutCv'),tip=$('cutTip'),hov=-1,FR=null;
        function nice(r){var s=Math.pow(10,Math.floor(Math.log10(r))),m=r/s;return (m<1.5?1:m<3?2:m<7?5:10)*s;}
        function draw(){if(!PR||pn.hidden||pn.dataset.min==='1')return;var R=cv.getBoundingClientRect(),dp=window.devicePixelRatio||1;cv.width=Math.max(10,R.width*dp);cv.height=Math.max(10,R.height*dp);var x=cv.getContext('2d');x.setTransform(dp,0,0,dp,0,0);
          var W=R.width,H=R.height,l=58,rr=16,t=10,b=28,pw=W-l-rr,ph=H-t-b,css=function(v){return getComputedStyle(document.documentElement).getPropertyValue(v).trim()||'#888';};
          var k0=Math.max(0,Math.floor(V0)),k1=Math.min(PR.n,Math.ceil(V1)),vis=PR.S.filter(function(s){return !hide[s.T.id];}),lo=1e9,hi=-1e9;vis.forEach(function(s){for(var k=k0;k<=k1;k++){var z=s.z[k];if(z===z){if(z<lo)lo=z;if(z>hi)hi=z;}}});
          if(st.water){var any=false;for(var k=k0;k<=k1;k++)if(PR.wet[k])any=true;if(any){hi=Math.max(hi,st.wl);lo=Math.min(lo,st.wl);}}
          if(lo>hi){lo=0;hi=10;}var pad=Math.max(1,(hi-lo)*0.08);lo-=pad;hi+=pad;var sy=nice((hi-lo)/5),y0=Math.floor(lo/sy)*sy,y1=Math.ceil(hi/sy)*sy;lo=y0;hi=y1;
          var X=function(k){return l+(k-V0)/(V1-V0)*pw;},Y=function(z){return t+(hi-z)/(hi-lo)*ph;};FR={X:X,Y:Y,l:l,pw:pw};
          x.clearRect(0,0,W,H);x.font='12px system-ui,Segoe UI,sans-serif';x.fillStyle=css('--ink');x.strokeStyle=css('--mute');
          for(var v=lo;v<=hi+1e-6;v+=sy){var yy=Math.round(Y(v))+0.5;x.setLineDash([10,3,2,3]);x.globalAlpha=.6;x.beginPath();x.moveTo(l,yy);x.lineTo(l+pw,yy);x.stroke();x.globalAlpha=1;x.setLineDash([]);x.textAlign='right';x.fillText(vnf(v,sy<1?1:0)+' m',l-6,yy+4);}
          var d0=PR.L*V0/PR.n,d1=PR.L*V1/PR.n,sx=nice((d1-d0)/6);x.textAlign='center';for(var dd=Math.ceil(d0/sx)*sx;dd<=d1+1e-6;dd+=sx){var xx=l+(dd-d0)/(d1-d0)*pw;x.beginPath();x.moveTo(xx,t+ph);x.lineTo(xx,t+ph+5);x.stroke();x.fillText(vnf(dd,sx<1?1:0)+' m',xx,t+ph+18);}
          x.textAlign='left';
          x.font='bold 12px system-ui';if(V0<=0){x.fillStyle='#18a058';x.fillText('A',l+2,t+12);}if(V1>=PR.n){x.fillStyle='#d03030';x.textAlign='right';x.fillText('B',l+pw-2,t+12);x.textAlign='left';}x.font='12px system-ui';x.save();x.beginPath();x.rect(l,t,pw,ph);x.clip();
          /* nước */
          var cur=vis.filter(function(s){return s.cur;})[0];
          if(st.water&&cur){x.fillStyle='rgba(42,116,168,.32)';x.strokeStyle='#2a74a8';x.lineWidth=1.5;for(var k=0;k<=PR.n;k++){if(!PR.wet[k]||cur.z[k]!==cur.z[k])continue;var k1=k;while(k1+1<=PR.n&&PR.wet[k1+1]&&cur.z[k1+1]===cur.z[k1+1])k1++;
              x.beginPath();x.moveTo(X(k),Y(st.wl));for(var q=k;q<=k1;q++)x.lineTo(X(q),Y(cur.z[q]));x.lineTo(X(k1),Y(st.wl));x.closePath();x.fill();x.beginPath();x.moveTo(X(k),Y(st.wl));x.lineTo(X(k1),Y(st.wl));x.stroke();k=k1;}}
          /* chuỗi */
          vis.forEach(function(s){x.strokeStyle=s.col;x.lineWidth=s.cur?2.2:1.6;x.beginPath();var pen=false;for(var k=0;k<=PR.n;k++){var z=s.z[k];if(z!==z){pen=false;continue;}pen?x.lineTo(X(k),Y(z)):x.moveTo(X(k),Y(z));pen=true;}x.stroke();
            if(s.cur){var gr=x.createLinearGradient(0,t,0,t+ph);gr.addColorStop(0,'rgba(120,150,80,.30)');gr.addColorStop(1,'rgba(120,100,70,.10)');x.fillStyle=gr;var k=0;while(k<=PR.n){while(k<=PR.n&&s.z[k]!==s.z[k])k++;if(k>PR.n)break;var k0=k;x.beginPath();x.moveTo(X(k0),t+ph);while(k<=PR.n&&s.z[k]===s.z[k]){x.lineTo(X(k),Y(s.z[k]));k++;}x.lineTo(X(k-1),t+ph);x.closePath();x.fill();}}});
          x.restore();x.strokeStyle=css('--line');x.lineWidth=1;x.strokeRect(l+.5,t+.5,pw,ph);
          if(hov>=0){var hx=X(hov);x.strokeStyle='#00b8d4';x.setLineDash([4,3]);x.beginPath();x.moveTo(hx,t);x.lineTo(hx,t+ph);x.stroke();x.setLineDash([]);vis.forEach(function(s){var z=s.z[hov];if(z===z){x.fillStyle=s.col;x.beginPath();x.arc(hx,Y(z),3.5,0,7);x.fill();}});}}
        cv.addEventListener('mousemove',function(e){if(!FR||!PR)return;var zh=$('cutZm');if(zh)zh.style.display='none';var R=cv.getBoundingClientRect(),px=e.clientX-R.left;if(PAN){var dk=(PAN.x-px)/FR.pw*(PAN.v1-PAN.v0),w=PAN.v1-PAN.v0,a0=Math.max(0,Math.min(PR.n-w,PAN.v0+dk));V0=a0;V1=a0+w;}var k=Math.round(V0+(px-FR.l)/FR.pw*(V1-V0));if(k<0||k>PR.n){hov=-1;tip.hidden=true;sH.visible=false;draw();render();return;}hov=k;
          var E=PR.A[0]+(PR.B[0]-PR.A[0])*k/PR.n,Nn=PR.A[1]+(PR.B[1]-PR.A[1])*k/PR.n,d=PR.L*k/PR.n,cur=PR.S.filter(function(s){return s.cur;})[0],zc=cur?cur.z[k]:NaN;
          tip.innerHTML='Cự ly '+vnf(d,1)+' m<br>X = '+vnf(Nn,2)+'<br>Y = '+vnf(E,2)+PR.S.filter(function(s){return !hide[s.T.id];}).slice().reverse().map(function(s){var z=s.z[k];return '<br><span style="color:'+s.col+'">■</span> '+esc(s.T.ten)+': '+(z===z?'<b>'+vnf(z,2)+' m</b>':'—');}).join('');
          tip.hidden=false;var tx=px+14;if(tx+tip.offsetWidth>R.width)tx=px-tip.offsetWidth-10;tip.style.left=tx+'px';tip.style.top='8px';
          if(zc===zc){sH.position.copy(wpos(E,Nn,zc+1));sH.visible=true;}else sH.visible=false;draw();render();});
        var PAN=null;cv.addEventListener('pointerdown',function(e){if(!PR||!FR)return;cv.setPointerCapture(e.pointerId);PAN={x:e.clientX-cv.getBoundingClientRect().left,v0:V0,v1:V1};cv.style.cursor='grabbing';});
        cv.addEventListener('pointerup',function(){PAN=null;cv.style.cursor='crosshair';});
        cv.addEventListener('wheel',function(e){if(!PR||!FR)return;e.preventDefault();var R=cv.getBoundingClientRect(),f=(e.clientX-R.left-FR.l)/FR.pw;f=Math.max(0,Math.min(1,f));var c=V0+f*(V1-V0),w=(V1-V0)*(e.deltaY>0?1.25:0.8);w=Math.max(Math.min(PR.n,20),Math.min(PR.n,w));V0=Math.max(0,c-f*w);V1=V0+w;if(V1>PR.n){V1=PR.n;V0=V1-w;}draw();},{passive:false});
        cv.addEventListener('dblclick',function(){if(PR){V0=0;V1=PR.n;draw();}});
        cv.addEventListener('mouseleave',function(){hov=-1;tip.hidden=true;sH.visible=false;draw();render();});
        $('cutCsv').onclick=function(){if(!PR)return;var hd=['cu_ly_m','X','Y'].concat(PR.S.map(function(s){return 'Z_'+s.T.id;})),rows=[hd.join(',')];
          for(var k=0;k<=PR.n;k++){var E=PR.A[0]+(PR.B[0]-PR.A[0])*k/PR.n,Nn=PR.A[1]+(PR.B[1]-PR.A[1])*k/PR.n;rows.push([(PR.L*k/PR.n).toFixed(2),Nn.toFixed(3),E.toFixed(3)].concat(PR.S.map(function(s){return s.z[k]===s.z[k]?s.z[k].toFixed(3):'';})).join(','));}
          var a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+rows.join('\n')],{type:'text/csv'}));a.download='MatCat_'+TR.id+'.csv';document.body.appendChild(a);a.click();a.remove();};
        window.addEventListener('resize',function(){if(!G.dead)draw();});
        G.cutCleanup=function(){if(pn.parentNode)pn.parentNode.removeChild(pn);};
        G.onEx=function(){place();};
        if(window._CUT){CUT.A=window._CUT.A;CUT.B=window._CUT.B;place();profile();}
      })();
    };img.src='data:image/jpeg;base64,'+TR.rgb;
  });
  return G;
}

/* ---------- Công trình 3D: mô hình BIM (Revit) – tách lẻ hạng mục, vật liệu, cấu kiện, trình diễn ---------- */
function bim3D(C,host,panel){
  var THREE=window.THREE,BM=C.bim,TRS=C.terrains||[],T26=TRS.filter(function(t){return t.id==='2023';})[0];
  var vnf=function(x,n){return x.toFixed(n).replace('.',',');};
  var GN=BM.nhom,GO=['dap','tran','cong','nql'],GC={dap:'#8d6e63',tran:'#607d8b',cong:'#455a64',nql:'#c49a3a'};
  var S={solo:'',mvis:{},spin:false,tod:'ngay',terr:true,water:true,wl:41.1,sel:-1},G={};
  var cnt={};BM.els.forEach(function(e){cnt[e[0]]=(cnt[e[0]]||0)+1;});
  panel.innerHTML='<h2>Công trình 3D</h2>'+
    '<div id="bStat" class="empty">Đang giải nén mô hình…</div><div id="bBody" hidden>'+
    '<h3>Hạng mục</h3><div class="seg" id="bSolo" style="flex-wrap:wrap"><button class="btn sm on" data-g="">Toàn bộ</button>'+GO.filter(function(g){return cnt[g];}).map(function(g){return '<button class="btn sm" data-g="'+g+'">'+esc(GN[g])+'</button>';}).join('')+'</div>'+
    '<div style="height:8px"></div>'+
    '<h3>Hướng nhìn</h3><div class="seg" id="bView" style="flex-wrap:wrap">'+[['3d','3D'],['top','Top'],['bottom','Bottom'],['front','Front'],['back','Back'],['left','Left'],['right','Right']].map(function(v){return '<button class="btn sm'+(v[0]==='3d'?' on':'')+'" data-v="'+v[0]+'">'+v[1]+'</button>';}).join('')+'</div><div style="height:8px"></div>'+
    '<h3>Trình diễn</h3><div class="seg" id="bTod"><button class="btn sm" data-v="sang">Sáng</button><button class="btn sm on" data-v="ngay">Trưa</button><button class="btn sm" data-v="chieu">Chiều</button><button class="btn sm" data-v="dem">Đêm</button></div>'+
    '<div class="seg" style="margin-top:6px;flex-wrap:wrap"><button class="btn sm" id="bTour" hidden style="display:none">▶ Tham quan</button><button class="btn sm" id="bSpin">⟳ Xoay tự động</button><button class="btn sm" id="bShot" hidden style="display:none">📷 Chụp ảnh 4K</button></div>'+
    '<h3>Mặt cắt</h3><div class="seg"><button class="btn sm" id="bCut">✂ Vẽ mặt cắt</button><button class="btn sm" id="bCutXb" hidden>Xoá mặt cắt</button></div><div id="bCutN" style="font-size:12px;color:var(--mute);margin:4px 0 2px;min-height:0"></div>'+
    '<h3>Mực nước hồ</h3><div style="display:flex;align-items:baseline;justify-content:space-between"><b class="num" id="bWlv" style="font-size:26px;color:var(--acc)">'+vnf(S.wl,2)+'</b></div>'+
    '<input type="range" id="bWl" min="0" max="60" step="0.05" value="'+S.wl+'" aria-label="Mực nước hồ"><label class="f"><input type="checkbox" id="bWat" checked> Hiện mặt nước</label>'+
    '<div class="res"><div><span class="note">Diện tích mặt hồ F</span><b class="num" id="bF">—</b></div><div><span class="note">Dung tích W</span><b class="num" id="bW">—</b></div></div><div class="res" style="grid-template-columns:1fr;margin-top:6px"><div><span class="note">Lưu lượng chảy qua tràn Q</span><b class="num" id="bQ">—</b></div></div>'+
    '<h3>Địa hình</h3><label class="f"><input type="checkbox" id="bTer" checked> Địa hình năm 2023</label>'+
    '</div>';
  var W=host.clientWidth,H=host.clientHeight,r=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});r.setPixelRatio(window.devicePixelRatio||1);r.setSize(W,H);r.outputColorSpace=THREE.SRGBColorSpace;host.insertBefore(r.domElement,host.firstChild);
  var sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(38,W/H,1,30000);cam.up.set(0,0,1);
  var hemi=new THREE.HemisphereLight(0xe6f0fa,0x6b5f4c,1.05),sun=new THREE.DirectionalLight(0xfff4e2,1.45);sc.add(hemi,sun);
  var ct=new window.OrbitControls(cam,r.domElement);ct.maxPolarAngle=Math.PI*0.495;var render=function(){r.render(sc,cam);};ct.addEventListener('change',render);
  G.resize=function(){var W=host.clientWidth,H=host.clientHeight;if(!W||!H)return;cam.aspect=W/H;cam.updateProjectionMatrix();r.setSize(W,H);render();};
  var bim=new THREE.Group();sc.add(bim);var Cx=BM.C[0],Cy=BM.C[1];
  var hud=$('bimHud'),cap=$('bimCap'),tip=$('bimTip');hud.hidden=true;hud.textContent='';
  /* bầu trời theo thời điểm */
  var TOD={sang:{sky:'linear-gradient(#7fa3cc,#f1c9a6 70%,#fde6cc)',hs:0xffe2c6,hg:0x5d5446,hi:0.85,sc:0xffc48a,si:1.25,sp:[650,-150,170]},
    ngay:{sky:'linear-gradient(#8fb5d9,#cddff0 70%,#eef2f4)',hs:0xe6f0fa,hg:0x6b5f4c,hi:1.05,sc:0xfff4e2,si:1.45,sp:[-450,-650,520]},
    chieu:{sky:'linear-gradient(#5a73a6,#ef9f6f 70%,#ffd39d)',hs:0xffd2b0,hg:0x4f4538,hi:0.8,sc:0xff9a55,si:1.3,sp:[-700,120,150]},
    dem:{sky:'linear-gradient(#04070d,#0b1530 70%,#1c2944)',hs:0x8aa0c8,hg:0x1a1a22,hi:0.38,sc:0xb8c8ff,si:0.35,sp:[300,400,600]}};
  function setTod(k){S.tod=k;var P=TOD[k];host.style.background=P.sky;hemi.color.setHex(P.hs);hemi.groundColor.setHex(P.hg);hemi.intensity=P.hi;sun.color.setHex(P.sc);sun.intensity=P.si;sun.position.set(P.sp[0],P.sp[1],P.sp[2]);
    document.querySelectorAll('#bTod button').forEach(function(b){b.classList.toggle('on',b.dataset.v===k);});(G.lamps||[]).forEach(function(m){m.material.emissiveIntensity=k==='dem'?1.6:0.15;});render();}
  setTod('ngay');
  var dec=function(s){return new Response(new Blob([b64d(s)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();};
  Promise.all([dec(BM.b64),dec(BM.eb64)]).then(function(a){
    var q=new Int16Array(a[0]),TE=new Uint16Array(a[1]),k=BM.q,mc={};G.TE=TE;G.lamps=[];
    G.meshes=BM.meshes.map(function(m){var p=new Float32Array(m.n*3);for(var i=0;i<m.n*3;i+=3){p[i]=q[m.o*3+i]*k;p[i+1]=q[m.o*3+i+1]*k;p[i+2]=q[m.o*3+i+2]*k+BM.C[2];}
      var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
      var lamp=/phat sang/i.test(m.m),key=m.c.join(',')+'/'+m.t+(lamp?'L':'');
      if(!mc[key])mc[key]=new THREE.MeshLambertMaterial({color:new THREE.Color(m.c[0]/255,m.c[1]/255,m.c[2]/255),transparent:m.t>0,opacity:1-m.t/100,side:THREE.DoubleSide,emissive:lamp?new THREE.Color(1,0.85,0.5):new THREE.Color(0,0,0),emissiveIntensity:lamp?0.15:0,depthWrite:m.t<50});
      var me=new THREE.Mesh(g,mc[key]);me.userData={m:m};if(lamp)G.lamps.push(me);bim.add(me);return me;});
    /* lưới nền */
    var bb=new THREE.Box3().setFromObject(bim);G.bbAll=bb;var gr=new THREE.GridHelper(2400,48,0x9aa7ad,0xc4ccd0);gr.rotation.x=Math.PI/2;gr.position.set((bb.min.x+bb.max.x)/2,(bb.min.y+bb.max.y)/2,bb.min.z-0.5);gr.material.transparent=true;gr.material.opacity=.45;sc.add(gr);G.grid=gr;
  /* ---------- MẶT CẮT CÔNG TRÌNH: chọn A → B, cắt mô hình BIM + địa hình, khung kéo thả ---------- */
  (function(){
    var CS={mode:0,A:null,B:null,flip:false,clip:false,data:null,view:null},grp3=new THREE.Group();sc.add(grp3);
    var note=$('bCutN'),btn=$('bCut');
    var pn=document.createElement('div');pn.id='bCutPn';pn.hidden=true;
    pn.style.cssText='position:absolute;left:12px;right:12px;bottom:12px;height:300px;z-index:6;background:var(--card,#fff);color:var(--ink,#1b2733);border:1px solid var(--line);border-radius:10px;box-shadow:0 8px 28px rgba(0,0,0,.22);display:flex;flex-direction:column;overflow:hidden';
    pn.innerHTML='<div id="bCutGrip" title="Kéo để đổi chiều cao" style="height:7px;cursor:ns-resize;flex:none;display:flex;justify-content:center;align-items:center"><span style="width:44px;height:3px;border-radius:2px;background:var(--line)"></span></div>'+
      '<div id="bCutHd" title="Kéo để di chuyển · nhấp đúp để đưa về chỗ cũ" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:2px 12px 6px;cursor:move;user-select:none;flex:none">'+
      '<b style="font-size:14px">⠿ Mặt cắt công trình</b><span class="num" id="bCutL" style="font-size:12px;color:var(--mute)"></span><span style="flex:1"></span>'+
      '<button class="btn sm" id="bCutFlip" title="Đổi chiều A ↔ B">⇄ Đổi chiều</button><button class="btn sm" id="bCutClip" title="Cắt mô hình 3D theo mặt cắt">◧ Cắt 3D</button><button class="btn sm" id="bCutPng">Xuất PNG</button><button class="btn sm" id="bCutMax" title="Phóng to khung">⤢</button><button class="btn sm" id="bCutMin" title="Thu gọn">▾</button><button class="btn sm" id="bCutCl" title="Đóng mặt cắt">✕</button></div>'+
      '<div id="bCutFT" style="display:flex;justify-content:space-between;gap:18px;flex-wrap:wrap;font:12px ui-monospace,Consolas,monospace;padding:0 12px 2px;flex:none"><span id="bCutFrom"></span><span id="bCutTo"></span></div>'+
      '<div id="bCutLg" hidden style="display:none;flex-wrap:wrap;gap:4px 12px;padding:0 12px 4px;font-size:11.5px;color:var(--mute);flex:none"></div>'+
      '<div style="position:relative;flex:1;min-height:60px"><canvas id="bCutCv" style="position:absolute;inset:0;width:100%;height:100%;cursor:crosshair"></canvas><div id="bCutZm" style="position:absolute;right:20px;bottom:30px;font-size:11px;color:var(--mute);pointer-events:none">Cuộn chuột để phóng · kéo để dịch · nhấp đúp để xem toàn tuyến</div><div id="bCutTip" hidden style="position:absolute;pointer-events:none;background:rgba(20,30,40,.85);color:#fff;font-size:11.5px;padding:3px 6px;border-radius:4px;white-space:nowrap"></div></div>';
    host.appendChild(pn);
    var cv=$('bCutCv'),tipc=$('bCutTip');
    var mk=function(c){var m=new THREE.Mesh(new THREE.SphereGeometry(1,16,12),new THREE.MeshBasicMaterial({color:c,depthTest:false}));m.renderOrder=9;return m;};
    var mA=mk(0x18a058),mB=mk(0xd03030),mH=mk(0x00e5ff),rbG=new THREE.BufferGeometry(),rb=new THREE.Line(rbG,new THREE.LineBasicMaterial({color:0xfff4a0,depthTest:false}));rb.renderOrder=9;rb.visible=false;mH.visible=false;grp3.add(mH,rb);var lnG=new THREE.BufferGeometry(),ln=new THREE.Line(lnG,new THREE.LineBasicMaterial({color:0xffd600,depthTest:false}));ln.renderOrder=9;grp3.add(mA,mB,ln);grp3.visible=false;mA.scale.setScalar(1);
    function pick(cx,cy){var b=r.domElement.getBoundingClientRect(),v=new THREE.Vector2((cx-b.left)/b.width*2-1,-(cy-b.top)/b.height*2+1);rc.setFromCamera(v,cam);
      var objs=(G.meshes||[]).filter(function(m){return m.visible;});if(G.X&&G.X.tm.visible)objs.push(G.X.tm);var h=rc.intersectObjects(objs,false)[0];if(h)return h.point.clone();
      var z=G.bbAll?G.bbAll.min.z:0,pl=new THREE.Plane(new THREE.Vector3(0,0,1),-z),p=new THREE.Vector3();return rc.ray.intersectPlane(pl,p)?p:null;}
    function marks(){var s=Math.max(0.6,cam.position.distanceTo(ct.target)/180);[mA,mB].forEach(function(m){m.scale.setScalar(s);});
      mA.visible=!!CS.A;mB.visible=!!CS.B;if(CS.A)mA.position.copy(CS.A);if(CS.B)mB.position.copy(CS.B);
      if(CS.A&&CS.B){lnG.setFromPoints([CS.A,CS.B]);ln.visible=true;}else ln.visible=false;grp3.visible=!!CS.A;render();}
    ct.addEventListener('change',function(){if(grp3.visible){var s=Math.max(0.6,cam.position.distanceTo(ct.target)/180);mA.scale.setScalar(s);mB.scale.setScalar(s);mH.scale.setScalar(s*0.8);}});
    var dn=null;r.domElement.addEventListener('pointerdown',function(e){dn=[e.clientX,e.clientY];});
    function setMode(v){CS.mode=v;btn.classList.toggle('on',v);btn.textContent=v?'Đang chọn… (Esc để huỷ)':'✂ Vẽ mặt cắt';r.domElement.style.cursor=v?'crosshair':'';note.textContent=v?(CS.A&&!CS.B?'Bấm điểm cuối B.':'Bấm điểm đầu A trên mô hình hoặc địa hình.'):'';if(!v){rb.visible=false;render();}}
    r.domElement.addEventListener('pointerup',function(e){if(!CS.mode||!dn||Math.hypot(e.clientX-dn[0],e.clientY-dn[1])>4)return;var p=pick(e.clientX,e.clientY);if(!p)return;
      if(!CS.A||CS.B){CS.A=p;CS.B=null;CS.flip=false;marks();setMode(true);}
      else{CS.B=p;setMode(false);marks();compute();}});
    var mraf=0,mv0=null;r.domElement.addEventListener('pointermove',function(e){if(!CS.mode||!CS.A||CS.B||e.buttons)return;mv0=[e.clientX,e.clientY];if(mraf)return;mraf=requestAnimationFrame(function(){mraf=0;var p=pick(mv0[0],mv0[1]);if(!p)return;rbG.setFromPoints([CS.A,p]);rb.visible=true;render();});});
    btn.onclick=function(){if(CS.mode){setMode(false);if(!CS.B){CS.A=null;marks();}return;}setMode(true);};
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&CS.mode){setMode(false);if(!CS.B){CS.A=null;marks();}}});
    /* tính mặt cắt: giao tam giác với mặt phẳng đứng qua A–B */
    function compute(){var A=CS.flip?CS.B:CS.A,B=CS.flip?CS.A:CS.B,ux=B.x-A.x,uy=B.y-A.y,L=Math.hypot(ux,uy);if(L<0.5)return;ux/=L;uy/=L;var nx=-uy,ny=ux;
      var polys=[],mats={},zmin=1e9,zmax=-1e9,EX=Math.max(80,L*0.3);/* lấy cả phần công trình kéo dài ra ngoài A–B (vd. chân mái thượng lưu) */
      (G.meshes||[]).forEach(function(me){if(!me.visible)return;var m=me.userData.m,p=me.geometry.attributes.position.array,segs=[];
        var bs=me.geometry.boundingSphere;if(bs){var dc=(bs.center.x-A.x)*nx+(bs.center.y-A.y)*ny;if(Math.abs(dc)>bs.radius)return;}
        for(var t=0;t<p.length;t+=9){var d0=(p[t]-A.x)*nx+(p[t+1]-A.y)*ny,d1=(p[t+3]-A.x)*nx+(p[t+4]-A.y)*ny,d2=(p[t+6]-A.x)*nx+(p[t+7]-A.y)*ny;
          if((d0>0&&d1>0&&d2>0)||(d0<0&&d1<0&&d2<0))continue;var D=[d0,d1,d2],out=[];
          for(var a=0;a<3;a++){var b=(a+1)%3,da=D[a],db=D[b];if((da<=0&&db>0)||(da>0&&db<=0)){var k=da/(da-db),ia=t+a*3,ib=t+b*3,x=p[ia]+(p[ib]-p[ia])*k,y=p[ia+1]+(p[ib+1]-p[ia+1])*k,z=p[ia+2]+(p[ib+2]-p[ia+2])*k;out.push([(x-A.x)*ux+(y-A.y)*uy,z]);}}
          if(out.length===2&&(out[0][0]>=-EX||out[1][0]>=-EX)&&(out[0][0]<=L+EX||out[1][0]<=L+EX))segs.push(out);}
        if(!segs.length)return;var sg=new Float32Array(segs.length*4);segs.forEach(function(q,i){sg[i*4]=q[0][0];sg[i*4+1]=q[0][1];sg[i*4+2]=q[1][0];sg[i*4+3]=q[1][1];if(q[0][1]<zmin)zmin=q[0][1];if(q[0][1]>zmax)zmax=q[0][1];if(q[1][1]<zmin)zmin=q[1][1];if(q[1][1]>zmax)zmax=q[1][1];});
        polys.push({c:m.c,t:m.t,name:m.m,g:m.g,s:sg});mats[m.m]=m.c;});
      var MO=[/Dat dap|đất đắp/i,/Tang loc|tầng lọc/i,/Cát|Cat loc/i,/Dăm|Dam soi/i,/Đá|VL Da/i,/Cỏ|Co \(/i],mo=function(n){for(var i=0;i<MO.length;i++)if(MO[i].test(n))return i;return 10;};polys.sort(function(p,q){return mo(p.name)-mo(q.name);});
      var hasDap=polys.some(function(P){return P.g==='dap';});if(hasDap){zmax=Math.max(zmax,(C.lv&&C.lv.tcs)||45.6);}
      /* địa hình */
      var t0=0,t1=L;polys.forEach(function(P){var g=P.s;for(var i=0;i<g.length;i+=2){if(g[i]<t0)t0=g[i];if(g[i]>t1)t1=g[i];}});t0=t0-(t0<-2?15:2);t1=t1+(t1>L+2?15:2);if(t0>-2)t0=0;if(t1<L+2)t1=L;
      var ter=[],showT=!!(G.X&&G.X.tm.visible);if(G.X&&G.X.zAt){var NS=Math.min(1600,Math.max(60,Math.round((t1-t0)/0.5)));for(var i=0;i<=NS;i++){var sx=t0+(t1-t0)*i/NS,qx=A.x+ux*sx,qy=A.y+uy*sx,z=G.X.zAt(qx,qy);ter.push([sx,z,G.X.wetAt(qx,qy)]);if(showT&&z===z){if(z<zmin)zmin=z;if(z>zmax)zmax=z;}}}
      if(zmin>zmax){zmin=S.wl-5;zmax=S.wl+5;}
      CS.data={L:L,t0:t0,t1:t1,polys:polys,ter:ter,showT:showT,hasDap:hasDap,zmin:zmin,zmax:zmax,A:A,B:B};CS.view=null;
      $('bCutL').textContent='Dài '+vnf(L,1)+' m';$('bCutFrom').textContent='A: X '+vnf(A.y+Cy,2)+'  Y '+vnf(A.x+Cx,2)+'  Z '+vnf(A.z,2);$('bCutTo').textContent='B: X '+vnf(B.y+Cy,2)+'  Y '+vnf(B.x+Cx,2)+'  Z '+vnf(B.z,2);$('bCutXb').hidden=false;
      $('bCutLg').innerHTML=Object.keys(mats).filter(function(k){return k!=='(khong vat lieu)';}).slice(0,24).map(function(k){var c=mats[k];return '<span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;vertical-align:-1px;margin-right:4px;background:rgb('+c[0]+','+c[1]+','+c[2]+')"></i>'+esc(k)+'</span>';}).join('')+
        (ter.length&&showT?'<span><i style="display:inline-block;width:14px;height:0;border-top:2px solid #6d4c41;vertical-align:3px;margin-right:4px"></i>Mặt đất</span>':'')+(S.water?'<span><i style="display:inline-block;width:14px;height:0;border-top:2px dashed #1e88e5;vertical-align:3px;margin-right:4px"></i>Mực nước '+vnf(S.wl,2)+' m</span>':'');
      if(CS.tr){grp3.remove(CS.tr);CS.tr.geometry.dispose();}var tv=[];polys.forEach(function(P){var g=P.s;for(var i=0;i<g.length;i+=4)tv.push(A.x+ux*g[i],A.y+uy*g[i],g[i+1],A.x+ux*g[i+2],A.y+uy*g[i+2],g[i+3]);});
      var tg=new THREE.BufferGeometry();tg.setAttribute('position',new THREE.Float32BufferAttribute(tv,3));CS.tr=new THREE.LineSegments(tg,new THREE.LineBasicMaterial({color:0xd32f2f,depthTest:false}));CS.tr.renderOrder=8;grp3.add(CS.tr);
      pn.hidden=false;if(CS.clip)applyClip();draw();render();}
    /* vẽ */
    function draw(){var d=CS.data;if(!d||pn.hidden)return;var W=cv.clientWidth,H=cv.clientHeight,dpr=window.devicePixelRatio||1;if(!W||!H)return;cv.width=W*dpr;cv.height=H*dpr;var x=cv.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,W,H);
      var ml=58,mr=14,mt=10,mb=26,pw=W-ml-mr,ph=H-mt-mb;
      if(!CS.view){var zr=Math.max(2,d.zmax-d.zmin),pad=zr*0.06;var z0=d.zmin-pad,z1=d.zmax+Math.max(pad,2);var span=(d.t1-d.t0)+d.L*0.04,sx=pw/Math.max(1,span),sz=ph/(z1-z0);var s=Math.min(sx,sz*1);/* tỉ lệ đứng = ngang khi vừa, nếu không thì phóng đứng */
        CS.view={s0:d.t0-d.L*0.02,k:sx,z0:z0,kz:Math.max(sx,sz)};if(sz<sx)CS.view.kz=sz;}
      var V=CS.view,X=function(s){return ml+(s-V.s0)*V.k;},Y=function(z){return mt+ph-(z-V.z0)*V.kz;};
      x.save();x.beginPath();x.rect(ml,mt,pw,ph);x.clip();
      var LVd={tcs:(C.lv&&C.lv.tcs)||45.6,dinh:(C.lv&&C.lv.dinh)||44.7};
      /* lưới */
      var st=function(r){var p=Math.pow(10,Math.floor(Math.log10(r))),c=[1,2,5,10];for(var i=0;i<4;i++)if(r/(c[i]*p)<=8)return c[i]*p;return 10*p;};
      var zs=st(ph/V.kz),ss=st(pw/V.k);x.strokeStyle='rgba(120,135,150,.18)';x.lineWidth=1;x.font='11px system-ui,sans-serif';
      for(var z=Math.ceil(V.z0/zs)*zs;z<V.z0+ph/V.kz;z+=zs){x.beginPath();x.moveTo(ml,Y(z));x.lineTo(ml+pw,Y(z));x.stroke();}
      for(var s=Math.ceil(V.s0/ss)*ss;s<V.s0+pw/V.k;s+=ss){x.beginPath();x.moveTo(X(s),mt);x.lineTo(X(s),mt+ph);x.stroke();}
      /* nước hồ: lan từ ô ngập của lòng hồ sang hai bên (kể cả chỗ thiếu số liệu địa hình) cho tới khi gặp mái đập/mặt đất cao hơn mực nước */
      if(S.water&&d.ter.length){var n=d.ter.length,wl=S.wl;
        if(!d.env||d.envN!==n){var env=new Float32Array(n).fill(NaN),ds=(d.t1-d.t0)/(n-1),T0=d.t0;d.polys.forEach(function(P){var g=P.s;for(var i=0;i<g.length;i+=4){var sa=g[i],sb=g[i+2];if(sa===sb)continue;var lo=Math.max(0,Math.ceil((Math.min(sa,sb)-T0)/ds)),hi=Math.min(n-1,Math.floor((Math.max(sa,sb)-T0)/ds));for(var k=lo;k<=hi;k++){var z=g[i+1]+(g[i+3]-g[i+1])*(T0+k*ds-sa)/(sb-sa);if(!(env[k]>=z))env[k]=z;}}});d.env=env;d.envN=n;}
        var bot=new Float32Array(n),wet=new Uint8Array(n),qu=[];for(var i=0;i<n;i++){var g=d.ter[i][1],e=d.env[i],bb=NaN;if(g===g)bb=g;if(e===e&&!(bb>=e))bb=e;bot[i]=bb;if(d.ter[i][2]&&!(bb>=wl)){wet[i]=1;qu.push(i);}}
        while(qu.length){var i=qu.pop();[i-1,i+1].forEach(function(j){if(j<0||j>=n||wet[j])return;if(bot[j]>=wl)return;var g=d.ter[j][1];if(g===g&&!d.ter[j][2]&&!(d.env[j]===d.env[j]))return;wet[j]=1;qu.push(j);});}
        x.strokeStyle='#2a74a8';x.lineWidth=1.4;
        for(var i=0;i<n;i++){if(!wet[i])continue;var j=i;while(j+1<n&&wet[j+1])j++;var s0=i>0?(d.ter[i-1][0]+d.ter[i][0])/2:d.t0,s1=j<n-1?(d.ter[j][0]+d.ter[j+1][0])/2:d.t1;
          x.fillStyle='rgba(42,116,168,.30)';x.beginPath();x.moveTo(X(s0),Y(wl));for(var q=i;q<=j;q++){var z=bot[q];x.lineTo(X(d.ter[q][0]),Y(z===z?Math.min(z,wl):V.z0-100));}x.lineTo(X(s1),Y(wl));x.closePath();x.fill();
          x.setLineDash([6,4]);x.beginPath();x.moveTo(X(s0),Y(wl));x.lineTo(X(s1),Y(wl));x.stroke();x.setLineDash([]);
          if(X(s1)-X(s0)>70){x.fillStyle='#2a74a8';x.font='11px system-ui,sans-serif';x.textAlign='left';x.textBaseline='bottom';x.fillText('MN hồ +'+vnf(wl,2),Math.max(X(s0),ml)+4,Y(wl)-3);}i=j;}}
      /* đất */
      if(d.ter.length&&d.showT){x.fillStyle='rgba(161,136,127,.28)';x.beginPath();var st0=false;for(var i=0;i<d.ter.length;i++){var q=d.ter[i];if(q[1]!==q[1])continue;if(!st0){x.moveTo(X(q[0]),Y(V.z0-50));st0=true;}x.lineTo(X(q[0]),Y(q[1]));}x.lineTo(X(d.ter[d.ter.length-1][0]),Y(V.z0-50));x.closePath();x.fill();
        x.strokeStyle='#6d4c41';x.lineWidth=1.6;x.beginPath();var pen=false;d.ter.forEach(function(q){if(q[1]!==q[1]){pen=false;return;}if(!pen){x.moveTo(X(q[0]),Y(q[1]));pen=true;}else x.lineTo(X(q[0]),Y(q[1]));});x.stroke();}
      /* công trình: tô theo cột điểm ảnh (chẵn–lẻ) – chịu được mô hình nhiều khối ghép, không cần vòng kín */
      var c0=Math.floor(ml),c1=Math.ceil(ml+pw),nc=c1-c0+1;
      d.polys.forEach(function(P){var g=P.s,c=P.c,bk=new Array(nc);
        for(var i=0;i<g.length;i+=4){var xa=X(g[i]),xb=X(g[i+2]);if(xa===xb)continue;var lo=Math.max(c0,Math.ceil(Math.min(xa,xb)-0.5)),hi=Math.min(c1,Math.floor(Math.max(xa,xb)-0.5));for(var k=lo;k<=hi;k++){var b=k-c0;(bk[b]=bk[b]||[]).push(i);}}
        x.fillStyle='rgba('+c[0]+','+c[1]+','+c[2]+','+(P.t>0?0.45:1)+')';
        for(var b=0;b<nc;b++){var Lb=bk[b];if(!Lb||Lb.length<2)continue;var pxc=c0+b+0.5,zs=[];for(var j=0;j<Lb.length;j++){var i2=Lb[j],xa=X(g[i2]),xb=X(g[i2+2]),t=(pxc-xa)/(xb-xa);zs.push(Y(g[i2+1]+(g[i2+3]-g[i2+1])*t));}
          zs.sort(function(p,q){return p-q;});for(var j=0;j+1<zs.length;j+=2)x.fillRect(c0+b,zs[j],1.02,zs[j+1]-zs[j]+0.3);}
        x.strokeStyle='rgba(20,20,20,.5)';x.lineWidth=.6;x.beginPath();for(var i=0;i<g.length;i+=4){x.moveTo(X(g[i]),Y(g[i+1]));x.lineTo(X(g[i+2]),Y(g[i+3]));}x.stroke();});
      /* cao trình thiết kế */
      if(d.hasDap){var lv=function(z,t,al){if(!(z>0))return;x.strokeStyle='rgba(110,120,130,.9)';x.setLineDash([5,4]);x.lineWidth=1;x.beginPath();x.moveTo(ml,Y(z));x.lineTo(ml+pw,Y(z));x.stroke();x.setLineDash([]);x.fillStyle='rgba(90,100,110,1)';x.font='10.5px system-ui,sans-serif';x.textAlign=al||'right';x.textBaseline='bottom';x.fillText(t,al==='left'?ml+pw*0.55:ml+pw-4,Y(z)-2);};
        lv(LVd.tcs,'Tường chắn sóng TK +'+vnf(LVd.tcs||0,2),'left');lv(LVd.dinh,'Đỉnh đập TK +'+vnf(LVd.dinh||0,2));}
      x.restore();
      /* trục */
      x.fillStyle='rgba(90,105,120,1)';x.textAlign='right';x.textBaseline='middle';for(var z=Math.ceil(V.z0/zs)*zs;z<V.z0+ph/V.kz;z+=zs)x.fillText(vnf(z,zs<1?1:0)+' m',ml-6,Y(z));
      x.textAlign='center';x.textBaseline='top';for(var s=Math.ceil(V.s0/ss)*ss;s<V.s0+pw/V.k;s+=ss)x.fillText(vnf(s,ss<1?1:0)+' m',X(s),mt+ph+5);
      x.save();x.translate(12,mt+ph/2);x.rotate(-Math.PI/2);x.textBaseline='middle';x.fillText('Cao trình (m)',0,0);x.restore();
      x.font='bold 12px system-ui,sans-serif';x.fillStyle='#18a058';x.textAlign='left';x.textBaseline='bottom';x.fillText('A',X(0)+3,mt+ph-3);x.fillStyle='#d03030';x.textAlign='right';x.fillText('B',X(d.L)-3,mt+ph-3);
      x.strokeStyle='var(--line)';x.strokeStyle='rgba(120,135,150,.5)';x.strokeRect(ml+.5,mt+.5,pw,ph);
      if(CS.hov){var hx=X(CS.hov[0]),hy=Y(CS.hov[1]);x.strokeStyle='#00b8d4';x.setLineDash([4,3]);x.beginPath();x.moveTo(hx,mt);x.lineTo(hx,mt+ph);x.stroke();x.setLineDash([]);x.fillStyle='#00b8d4';x.beginPath();x.arc(hx,hy,3.5,0,7);x.fill();}
      CS.tf={X:X,Y:Y,ml:ml,mt:mt,pw:pw,ph:ph};}
    var reset;
    /* tương tác khung vẽ: cuộn để phóng, kéo để dịch, nhấp đúp để về toàn tuyến */
    cv.addEventListener('wheel',function(e){if(!CS.view)return;e.preventDefault();var b=cv.getBoundingClientRect(),T=CS.tf,mx=e.clientX-b.left,my=e.clientY-b.top,V=CS.view,f=Math.exp(-e.deltaY*0.0015);
      var s=V.s0+(mx-T.ml)/V.k,z=V.z0+(T.mt+T.ph-my)/V.kz;if(e.shiftKey){V.kz*=f;}else if(e.ctrlKey||e.altKey){V.k*=f;}else{V.k*=f;V.kz*=f;}V.s0=s-(mx-T.ml)/V.k;V.z0=z-(T.mt+T.ph-my)/V.kz;draw();},{passive:false});
    var pd=null;cv.addEventListener('pointerdown',function(e){if(!CS.view)return;pd=[e.clientX,e.clientY,CS.view.s0,CS.view.z0];cv.setPointerCapture(e.pointerId);cv.style.cursor='grabbing';});
    cv.addEventListener('pointermove',function(e){var b=cv.getBoundingClientRect();if(pd){var V=CS.view;V.s0=pd[2]-(e.clientX-pd[0])/V.k;V.z0=pd[3]+(e.clientY-pd[1])/V.kz;draw();return;}
      if(!CS.tf)return;var zh=$('bCutZm');if(zh)zh.style.display='none';var T=CS.tf,mx=e.clientX-b.left,my=e.clientY-b.top;if(mx<T.ml||mx>T.ml+T.pw||my<T.mt||my>T.mt+T.ph){hovOff();return;}
      var V=CS.view,s=V.s0+(mx-T.ml)/V.k,z=V.z0+(T.mt+T.ph-my)/V.kz,d=CS.data,zt='',zg=NaN;if(d.ter.length&&d.showT){var i=Math.round((s-d.t0)/(d.t1-d.t0)*(d.ter.length-1));if(i>=0&&i<d.ter.length)zg=d.ter[i][1];if(zg===zg)zt='<br><span style="color:#a1887f">■</span> Mặt đất: <b>'+vnf(zg,2)+' m</b>';}
      var ux=(d.B.x-d.A.x)/d.L,uy=(d.B.y-d.A.y)/d.L,px=d.A.x+ux*s,py=d.A.y+uy*s;
      tipc.innerHTML='Cự ly '+vnf(s,1)+' m<br>X = '+vnf(py+Cy,2)+'<br>Y = '+vnf(px+Cx,2)+'<br>Cao trình con trỏ: <b>'+vnf(z,2)+' m</b>'+zt;tipc.hidden=false;var x=mx+14,y=8;if(x+tipc.offsetWidth>b.width)x=mx-tipc.offsetWidth-10;tipc.style.left=x+'px';tipc.style.top=y+'px';
      CS.hov=[s,z];if(s>=0&&s<=d.L){mH.position.set(px,py,z);mH.visible=true;}else mH.visible=false;draw();render();});
    function hovOff(){tipc.hidden=true;if(CS.hov||mH.visible){CS.hov=null;mH.visible=false;draw();render();}}
    cv.addEventListener('pointerup',function(){pd=null;cv.style.cursor='crosshair';});cv.addEventListener('pointerleave',function(){hovOff();});
    cv.addEventListener('dblclick',function(){CS.view=null;draw();});
    /* cắt 3D */
    var clipPl=new THREE.Plane();function mats(){var L=[];(G.meshes||[]).forEach(function(m){if(L.indexOf(m.material)<0)L.push(m.material);});if(G.X){L.push(G.X.tm.material,G.X.wm.material);}return L;}
    function applyClip(){var d=CS.data;r.localClippingEnabled=true;var on=CS.clip&&d;if(on){var A=d.A,ux=d.B.x-A.x,uy=d.B.y-A.y,L=Math.hypot(ux,uy),n=new THREE.Vector3(-uy/L,ux/L,0),side=Math.sign((cam.position.x-A.x)*n.x+(cam.position.y-A.y)*n.y)||1;
        clipPl.normal.copy(n).multiplyScalar(-side);clipPl.constant=side*(n.x*A.x+n.y*A.y);}
      mats().forEach(function(m){m.clippingPlanes=on?[clipPl]:null;m.clipShadows=false;m.needsUpdate=true;});$('bCutClip').classList.toggle('on',!!on);render();}
    $('bCutClip').onclick=function(){CS.clip=!CS.clip;applyClip();};
    $('bCutFlip').onclick=function(){if(!CS.A||!CS.B)return;CS.flip=!CS.flip;compute();};
    var clearAll=function(){if(CS.tr){grp3.remove(CS.tr);CS.tr.geometry.dispose();CS.tr=null;}pn.hidden=true;CS.A=CS.B=null;CS.data=null;CS.clip=false;CS.hov=null;mH.visible=false;rb.visible=false;$('bCutXb').hidden=true;applyClip();marks();};$('bCutCl').onclick=clearAll;$('bCutXb').onclick=clearAll;
    var body=function(){return [ $('bCutFT'),cv.parentNode ];};
    $('bCutMin').onclick=function(){var mn=pn.dataset.min!=='1';pn.dataset.min=mn?'1':'0';if(mn){pn.dataset.h=pn.style.height;pn.style.height='auto';}else pn.style.height=pn.dataset.h||'300px';body().forEach(function(el){el.style.display=mn?'none':'';});this.textContent=mn?'▴':'▾';if(!mn)draw();};
    $('bCutMax').onclick=function(){if(pn.dataset.min==='1')$('bCutMin').onclick();var big=pn.dataset.max!=='1';pn.dataset.max=big?'1':'0';if(big){pn.dataset.prev=pn.style.height;reset();pn.style.height=(host.clientHeight-24)+'px';}else pn.style.height=pn.dataset.prev||'300px';this.textContent=big?'⤡':'⤢';this.title=big?'Thu nhỏ khung':'Phóng to khung';draw();};
    $('bCutPng').onclick=function(){var a=document.createElement('a');a.href=cv.toDataURL('image/png');a.download='MatCat_CongTrinh.png';document.body.appendChild(a);a.click();a.remove();};
    /* khung: kéo di chuyển, kéo mép trên đổi chiều cao, nhấp đúp tiêu đề để đưa về chỗ cũ */
    var hd=$('bCutHd');reset=function(){pn.style.left='12px';pn.style.right='12px';pn.style.bottom='12px';pn.style.width='';pn.style.top='';};
    hd.addEventListener('pointerdown',function(e){if(e.button!==0||e.target.closest('button,input,label,a'))return;e.preventDefault();hd.setPointerCapture(e.pointerId);
      var hr=host.getBoundingClientRect(),pr=pn.getBoundingClientRect(),dx=e.clientX-pr.left,dy=e.clientY-pr.top,w=pr.width,h=pr.height;pn.style.width=w+'px';pn.style.right='auto';
      var mv=function(ev){var x=Math.max(0,Math.min(hr.width-w,ev.clientX-hr.left-dx)),y=Math.max(0,Math.min(hr.height-h,ev.clientY-hr.top-dy));pn.style.left=x+'px';pn.style.bottom=(hr.height-y-h)+'px';},
      up=function(){hd.removeEventListener('pointermove',mv);hd.removeEventListener('pointerup',up);};hd.addEventListener('pointermove',mv);hd.addEventListener('pointerup',up);});
    hd.addEventListener('dblclick',function(e){if(e.target.closest('button'))return;reset();draw();});
    var gp=$('bCutGrip');gp.addEventListener('pointerdown',function(e){e.preventDefault();gp.setPointerCapture(e.pointerId);var hr=host.getBoundingClientRect(),y0=e.clientY,h0=pn.offsetHeight,b0=parseFloat(pn.style.bottom)||12;
      pn.dataset.max='0';$('bCutMax').textContent='⤢';var mv=function(ev){var h=Math.max(150,Math.min(hr.height-b0-6,h0+(y0-ev.clientY)));pn.style.height=h+'px';draw();},up=function(){gp.removeEventListener('pointermove',mv);gp.removeEventListener('pointerup',up);};gp.addEventListener('pointermove',mv);gp.addEventListener('pointerup',up);});
    /* khung nhỏ: thu chiều rộng theo mép phải */
    if(window.ResizeObserver)new ResizeObserver(function(){draw();}).observe(pn);
    G.cutRedraw=function(){if(CS.data&&!pn.hidden){compute();}};
  })();
  /* ---------- HƯỚNG NHÌN KIỂU REVIT: ViewCube + nút Top/Bottom/Front/Back/Left/Right ---------- */
  (function(){
    var V3=THREE.Vector3,below=false;
    var FACES=[{k:'top',t:'TOP',n:[0,0,1],u:[1,0,0],v:[0,-1,0]},{k:'bottom',t:'BOTTOM',n:[0,0,-1],u:[1,0,0],v:[0,1,0]},
      {k:'front',t:'FRONT',n:[0,-1,0],u:[1,0,0],v:[0,0,-1]},{k:'back',t:'BACK',n:[0,1,0],u:[-1,0,0],v:[0,0,-1]},
      {k:'left',t:'LEFT',n:[-1,0,0],u:[0,-1,0],v:[0,0,-1]},{k:'right',t:'RIGHT',n:[1,0,0],u:[0,1,0],v:[0,0,-1]}];
    var vb=document.createElement('div');vb.id='bVc';vb.style.cssText='position:absolute;top:10px;right:10px;z-index:5;display:flex;flex-direction:column;align-items:center;gap:2px;user-select:none';
    vb.innerHTML='<canvas id="bVcCv" width="140" height="140" style="width:140px;height:140px;cursor:pointer" title="Bấm mặt/cạnh/góc để đổi hướng nhìn"></canvas>'+
      '<div style="display:flex;gap:4px"><button class="btn sm" id="bVcHome" title="Về hướng nhìn 3D mặc định">⌂ 3D</button></div>';
    host.appendChild(vb);var cv=$('bVcCv'),cx=cv.getContext('2d'),dpr=window.devicePixelRatio||1;cv.width=140*dpr;cv.height=140*dpr;
    var ARW=[{k:'up',p:[70,7],d:[0,-1]},{k:'down',p:[70,133],d:[0,1]},{k:'left',p:[7,70],d:[-1,0]},{k:'right',p:[133,70],d:[1,0]}];
    var hov=null,R=new THREE.Matrix4(),q=new V3(),FR={};
    /* hệ trục riêng từng hạng mục (như hệ dự án trong Revit): trục dài công trình = Left↔Right, Front nhìn từ phía hồ */
    function phi(){var g=S.solo;if(!g)return 0;if(FR[g]!=null)return FR[g];var sx=0,sy=0,n=0,xs=[];(G.meshes||[]).forEach(function(me){if(me.userData.m.g!==g)return;var p=me.geometry.attributes.position.array;for(var i=0;i<p.length;i+=27){xs.push(p[i],p[i+1]);sx+=p[i];sy+=p[i+1];n++;}});if(!n)return 0;
      var mx=sx/n,my=sy/n,a=0,bb=0,c=0;for(var i=0;i<xs.length;i+=2){var dx=xs[i]-mx,dy=xs[i+1]-my;a+=dx*dx;bb+=dx*dy;c+=dy*dy;}var f=0.5*Math.atan2(2*bb,a-c);
      var wx=0,wy=0;if(G.X&&G.X.wm&&G.X.wm.geometry){G.X.wm.geometry.computeBoundingSphere();var ws=G.X.wm.geometry.boundingSphere;if(ws){wx=ws.center.x-mx;wy=ws.center.y-my;}}
      if((-Math.sin(f))*wx+Math.cos(f)*wy>0)f+=Math.PI;/* -ey (phía camera Front) hướng về hồ */
      FR[g]=f;return f;}
    function rot(a){var f=phi(),c=Math.cos(f),s=Math.sin(f);return [c*a[0]-s*a[1],s*a[0]+c*a[1],a[2]];}
    function P(a){q.set(a[0],a[1],a[2]).transformDirection(R);return q.clone();}  /* hướng trong hệ camera */
    function geo(){R.copy(cam.matrixWorldInverse);var s=30,C=[70,70],out=[];
      FACES.forEach(function(f){var n=P(rot(f.n));if(n.z<=0.02)return;var U=P(rot(f.u)),V=P(rot(f.v)),c=[C[0]+s*n.x,C[1]-s*n.y];out.push({f:f,z:n.z,a:s*U.x,b:-s*U.y,c:s*V.x,d:-s*V.y,e:c[0],g:c[1]});});
      return out.sort(function(p,q){return p.z-q.z;});}
    function draw(){var L=geo();cx.setTransform(dpr,0,0,dpr,0,0);cx.clearRect(0,0,140,140);
      /* vòng la bàn */
      var nd=P([0,1,0]);cx.strokeStyle='rgba(120,135,150,.55)';cx.lineWidth=1;cx.beginPath();cx.ellipse(70,70,50,50*Math.abs(P([0,0,1]).y)+6,0,0,7);cx.stroke();
      var nl=Math.hypot(nd.x,nd.y);if(nl>0.15){cx.fillStyle='#c62828';cx.font='bold 11px system-ui,sans-serif';cx.textAlign='center';cx.textBaseline='middle';cx.fillText('B',70+50*nd.x/nl,70-(50*Math.abs(P([0,0,1]).y)+6)*nd.y/nl);}
      L.forEach(function(o){cx.setTransform(dpr*o.a/30,dpr*o.b/30,dpr*o.c/30,dpr*o.d/30,dpr*o.e,dpr*o.g);
        var h=hov&&hov.f===o.f;cx.fillStyle=h?'#cfe6f7':'#eef2f5';cx.strokeStyle='#7d8a96';cx.lineWidth=1.2*30/Math.max(8,Math.hypot(o.a,o.b));cx.beginPath();cx.rect(-30,-30,60,60);cx.fill();cx.stroke();
        if(h&&hov.zone){cx.fillStyle='rgba(30,136,229,.35)';var zu=hov.zone[0],zv=hov.zone[1],x0=zu<0?-30:zu>0?18:-18,x1=zu<0?-18:zu>0?30:18,y0=zv<0?-30:zv>0?18:-18,y1=zv<0?-18:zv>0?30:18;cx.fillRect(x0,y0,x1-x0,y1-y0);}
        cx.fillStyle='#34424f';cx.font='bold 11px system-ui,sans-serif';cx.textAlign='center';cx.textBaseline='middle';cx.fillText(o.f.t,0,1);});
      cx.setTransform(dpr,0,0,dpr,0,0);ARW.forEach(function(a){var h=hov&&hov.arrow===a.k,x0=a.p[0],y0=a.p[1],dx=a.d[0],dy=a.d[1];cx.fillStyle=h?'#1e88e5':'rgba(70,85,100,.75)';cx.beginPath();cx.moveTo(x0+dx*7,y0+dy*7);cx.lineTo(x0-dy*7-dx*3,y0+dx*7-dy*3);cx.lineTo(x0+dy*7-dx*3,y0-dx*7-dy*3);cx.closePath();cx.fill();});
      cx.setTransform(1,0,0,1,0,0);}
    function hitCube(e){var b0=cv.getBoundingClientRect(),ax=e.clientX-b0.left,ay=e.clientY-b0.top;for(var k=0;k<ARW.length;k++){if(Math.hypot(ax-ARW[k].p[0],ay-ARW[k].p[1])<11)return {arrow:ARW[k].k};}var b=cv.getBoundingClientRect(),mx=e.clientX-b.left,my=e.clientY-b.top,L=geo();
      for(var i=L.length-1;i>=0;i--){var o=L[i],det=o.a*o.d-o.b*o.c;if(Math.abs(det)<1e-6)continue;var px=mx-o.e,py=my-o.g,u=(o.d*px-o.c*py)/det*30,v=(-o.b*px+o.a*py)/det*30;
        if(Math.abs(u)<=30&&Math.abs(v)<=30){var zu=u>18?1:u<-18?-1:0,zv=v>18?1:v<-18?-1:0;return {f:o.f,zone:(zu||zv)?[zu,zv]:null};}}return null;}
    cv.addEventListener('pointermove',function(e){var h=hitCube(e);cv.title=h&&h.arrow?'Lật sang mặt bên '+{up:'trên',down:'dưới',left:'trái',right:'phải'}[h.arrow]:'Bấm mặt/cạnh/góc để đổi hướng nhìn';if((h&&h.f)!==(hov&&hov.f)||(h&&h.arrow)!==(hov&&hov.arrow)||JSON.stringify(h&&h.zone)!==JSON.stringify(hov&&hov.zone)){hov=h;draw();}});
    cv.addEventListener('pointerleave',function(){hov=null;draw();});
    cv.addEventListener('click',function(e){var h=hitCube(e);if(!h)return;if(h.arrow){roll(h.arrow);return;}var f=h.f,d=new V3().fromArray(rot(f.n));if(h.zone){d.add(new V3().fromArray(rot(f.u)).multiplyScalar(h.zone[0]));d.add(new V3().fromArray(rot(f.v)).multiplyScalar(-h.zone[1]));}look(d.normalize(),h.zone?null:f.k);});
    /* đưa camera nhìn theo hướng d (từ tâm hạng mục ra camera) */
    function look(d,key){var g=S.solo,bx=new THREE.Box3();(G.meshes||[]).forEach(function(me){if(me.visible&&(!g||me.userData.m.g===g))bx.expandByObject(me);});if(bx.isEmpty())return;
      if(typeof stopTour==='function')stopTour();
      var c=bx.getCenter(new V3()),dir=d.clone();if(Math.abs(dir.z)>0.999){var e0=rot([0,-0.0015,0]);dir.set(e0[0],e0[1],Math.sign(dir.z));dir.normalize();}
      below=dir.z<-0.05;ct.maxPolarAngle=(below||S.solo)?Math.PI:Math.PI*0.495;ct.minPolarAngle=0;
      if(G.X){G.X.tm.visible=G.X.tm.visible&&!below;G.X.wm.visible=G.X.wm.visible&&!below;}if(G.grid)G.grid.visible=!below;if(!below&&typeof vis==='function')vis();
      var up=Math.abs(dir.z)>0.99?new V3().fromArray(rot([0,dir.z>0?1:-1,0])):new V3(0,0,1),rr=new V3().crossVectors(up,dir).normalize(),uu=new V3().crossVectors(dir,rr).normalize();
      var hw=0,hh=0,hd=0,mn=bx.min,mx=bx.max;for(var i=0;i<8;i++){var p=new V3(i&1?mx.x:mn.x,i&2?mx.y:mn.y,i&4?mx.z:mn.z).sub(c);hw=Math.max(hw,Math.abs(p.dot(rr)));hh=Math.max(hh,Math.abs(p.dot(uu)));hd=Math.max(hd,Math.abs(p.dot(dir)));}
      var th=Math.tan(cam.fov*Math.PI/360),dist=Math.max(hw/(th*cam.aspect),hh/th)*1.12+hd;
      var P1=c.clone().add(dir.clone().multiplyScalar(dist)),T1=c.clone(),P0=cam.position.clone(),T0=ct.target.clone(),t0=performance.now(),D=800;cancelAnimationFrame(anim);
      var step=function(t){var u=Math.min(1,(t-t0)/D),e=u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2;cam.position.lerpVectors(P0,P1,e);ct.target.lerpVectors(T0,T1,e);
        /* nội suy theo cầu để không xuyên qua tâm */var off=cam.position.clone().sub(ct.target),r0=P0.clone().sub(T0).length();var dd=P0.clone().sub(T0).normalize().lerp(dir,e);if(dd.lengthSq()<1e-6)dd.copy(dir);dd.normalize();cam.position.copy(ct.target).add(dd.multiplyScalar(r0+(dist-r0)*e));
        ct.update();render();if(u<1)anim=requestAnimationFrame(step);};anim=requestAnimationFrame(step);
      document.querySelectorAll('#bView button').forEach(function(b){b.classList.toggle('on',b.dataset.v===key);});}
    /* mũi tên: lật 90° sang mặt kề theo hướng màn hình, bắt vào trục gần nhất của hệ hạng mục */
    function roll(k){cam.updateMatrixWorld();var m=cam.matrixWorld.elements,rx=new V3(m[0],m[1],m[2]),uy=new V3(m[4],m[5],m[6]),fw=cam.position.clone().sub(ct.target).normalize();
      var nd={up:uy,down:uy.clone().negate(),left:rx.clone().negate(),right:rx}[k].clone();
      var best=null,bd=-2,bk=null;Object.keys(DIRS).forEach(function(key){var v=new V3().fromArray(rot(DIRS[key])),dd=v.dot(nd);if(dd>bd){bd=dd;best=v;bk=key;}});
      var cur=null,cd=-2;Object.keys(DIRS).forEach(function(key){var v=new V3().fromArray(rot(DIRS[key])),dd=v.dot(fw);if(dd>cd){cd=dd;cur=v;}});
      if(cd>0.97)look(best,bk);else{/* đang nhìn xiên: xoay 90° quanh trục màn hình */var ax=(k==='up'||k==='down')?rx.clone().multiplyScalar(k==='up'?-1:1):uy.clone().multiplyScalar(k==='left'?-1:1);look(fw.clone().applyAxisAngle(ax,Math.PI/2).normalize(),null);}}
    var DIRS={top:[0,0,1],bottom:[0,0,-1],front:[0,-1,0],back:[0,1,0],left:[-1,0,0],right:[1,0,0]};
    document.querySelectorAll('#bView button').forEach(function(b){b.onclick=function(){var v=b.dataset.v;if(v==='3d'){home();return;}look(new V3().fromArray(rot(DIRS[v])),v);};});
    function home(){below=false;ct.maxPolarAngle=S.solo?Math.PI:Math.PI*0.495;if(G.grid)G.grid.visible=true;if(typeof vis==='function')vis();fly(S.solo||'');document.querySelectorAll('#bView button').forEach(function(b){b.classList.toggle('on',b.dataset.v==='3d');});}
    $('bVcHome').onclick=home;
    G.vcSolo=function(){setTimeout(draw,0);below=false;ct.maxPolarAngle=S.solo?Math.PI:Math.PI*0.495;if(G.grid)G.grid.visible=true;document.querySelectorAll('#bView button').forEach(function(b){b.classList.toggle('on',b.dataset.v==='3d');});};
    ct.addEventListener('change',draw);draw();G.vcDraw=draw;
  })();


    /* hộp bao từng phần tử (để đo kích thước) */
    var EB=new Float32Array(BM.els.length*6);for(var i=0;i<BM.els.length;i++){EB[i*6]=EB[i*6+1]=EB[i*6+2]=1e9;EB[i*6+3]=EB[i*6+4]=EB[i*6+5]=-1e9;}
    G.meshes.forEach(function(me){var p=me.geometry.attributes.position.array,t0=me.userData.m.o/3;for(var t=0;t<p.length/9;t++){var e=TE[t0+t]*6;for(var v=0;v<3;v++){var o=t*9+v*3;for(var c=0;c<3;c++){var val=p[o+c];if(val<EB[e+c])EB[e+c]=val;if(val>EB[e+3+c])EB[e+3+c]=val;}}}});G.EB=EB;
    buildMats();fly('',true);$('bStat').hidden=true;$('bBody').hidden=false;sumTxt();render();
  });
  function sumTxt(){if(!$('bSum'))return;var g=S.solo,n=g?cnt[g]:BM.els.length,tri=0;(G.meshes||[]).forEach(function(me){if(!g||me.userData.m.g===g)tri+=me.userData.m.n/3;});
    $('bSum').textContent=(g?GN[g]:'Toàn bộ công trình')+': '+n+' cấu kiện · '+Math.round(tri).toLocaleString('vi-VN')+' tam giác';}
  function vis(){(G.meshes||[]).forEach(function(me){var m=me.userData.m;me.visible=S.mvis[m.g+'|'+m.m]!==false&&(!S.solo||m.g===S.solo);});if(G.sel)G.sel.visible=true;if(G.X){G.X.wm.visible=S.water&&!S.solo;G.X.tm.visible=S.terr&&!S.solo;G.grid.visible=!(S.terr&&!S.solo);}if(FL)FL.update(S.wl,flowVis());if(G.cutRedraw)G.cutRedraw();render();}
  function buildMats(){if(!$('bMats'))return;var rows={};(G.meshes||[]).forEach(function(me){var m=me.userData.m;if(S.solo&&m.g!==S.solo)return;var k=m.g+'|'+m.m;if(!rows[k])rows[k]={m:m,n:0};rows[k].n+=m.n/3;});
    var L=Object.keys(rows).sort(function(a,b){return rows[b].n-rows[a].n;});
    $('bMats').innerHTML=L.map(function(k){var m=rows[k].m,on=S.mvis[k]!==false;return '<label style="display:flex;align-items:center;gap:6px;padding:3px 8px;border-bottom:1px solid var(--line);font-size:12px;cursor:pointer"><input type="checkbox" data-k="'+esc(k)+'"'+(on?' checked':'')+'><i style="width:12px;height:12px;border-radius:3px;border:1px solid rgba(0,0,0,.2);background:rgb('+m.c.join(',')+')"></i><span style="flex:1">'+esc(m.m)+(S.solo?'':' <span style="color:var(--mute)">· '+esc(GN[m.g]||m.g)+'</span>')+'</span><span class="num" style="color:var(--mute)">'+Math.round(rows[k].n).toLocaleString('vi-VN')+'</span></label>';}).join('');
    $('bMats').querySelectorAll('input').forEach(function(c){c.onchange=function(){S.mvis[c.dataset.k]=c.checked;vis();};});}
  /* bay camera tới hạng mục */
  var anim=null;
  function fly(g,now,dur){var bx=new THREE.Box3();(G.meshes||[]).forEach(function(me){if(!g||me.userData.m.g===g)bx.expandByObject(me);});if(bx.isEmpty())return;
    var c=bx.getCenter(new THREE.Vector3()),sz=bx.getSize(new THREE.Vector3()),longX=sz.x>sz.y;
    var side={dap:[1,0],tran:[-0.3,-1],cong:[0.2,-1],nql:[0.7,-0.7],'':[0.75,-0.65]}[g]||[0.7,-0.7];
    var dir=new THREE.Vector3(side[0],side[1],0).normalize();dir.z=g?0.62:0.75;dir.normalize();
    var th=Math.tan(cam.fov*Math.PI/360),Lh=Math.max(sz.x,sz.y)/2,d=Math.max(Lh/(th*cam.aspect),sz.z/th,Lh*0.9/th)*1.25;
    var P1=c.clone().add(dir.multiplyScalar(d)),T1=c.clone();
    if(now){cam.position.copy(P1);ct.target.copy(T1);ct.update();render();return;}
    var P0=cam.position.clone(),T0=ct.target.clone(),t0=performance.now(),D=dur||1100;cancelAnimationFrame(anim);
    var step=function(t){var u=Math.min(1,(t-t0)/D),e=u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2;cam.position.lerpVectors(P0,P1,e);ct.target.lerpVectors(T0,T1,e);ct.update();render();if(u<1)anim=requestAnimationFrame(step);};anim=requestAnimationFrame(step);}
  function setSolo(g){S.solo=g;document.querySelectorAll('#bSolo button').forEach(function(b){b.classList.toggle('on',b.dataset.g===g);});vis();buildMats();sumTxt();if(G.vcSolo)G.vcSolo();fly(g);}
  document.querySelectorAll('#bSolo button').forEach(function(b){b.onclick=function(){stopTour();setSolo(b.dataset.g);};});
  document.querySelectorAll('#bTod button').forEach(function(b){b.onclick=function(){setTod(b.dataset.v);};});
  /* xoay tự động */
  var spr=0;function spinLoop(){if(spr)return;var tick=function(){spr=0;if(!S.spin||G.dead)return;ct.autoRotate=true;ct.autoRotateSpeed=0.9;ct.update();render();spr=requestAnimationFrame(tick);};spr=requestAnimationFrame(tick);}
  $('bSpin').onclick=function(){S.spin=!S.spin;this.classList.toggle('on',S.spin);ct.autoRotate=S.spin;if(S.spin)spinLoop();};
  /* tham quan: lần lượt từng hạng mục */
  var tour=null;function stopTour(){if(!tour)return;clearTimeout(tour.t);tour=null;$('bTour').textContent='▶ Tham quan';$('bTour').classList.remove('on');cap.hidden=true;S.spin=false;ct.autoRotate=false;$('bSpin').classList.remove('on');}
  $('bTour').onclick=function(){if(tour){stopTour();return;}var seq=[''].concat(GO.filter(function(g){return cnt[g];})).concat(['']),i=0;tour={};this.textContent='■ Dừng';this.classList.add('on');
    var next=function(){if(!tour)return;if(i>=seq.length){stopTour();setSolo('');return;}var g=seq[i++];setSolo(g);cap.hidden=false;
      cap.innerHTML='<b style="font-size:18px">'+(g?esc(GN[g]):(i===1?'Cụm công trình đầu mối hồ Hòa Trung':'Toàn cảnh'))+'</b><br><span style="opacity:.85">'+(g?cnt[g]+' cấu kiện':BM.els.length+' cấu kiện · 4 hạng mục')+'</span>';
      setTimeout(function(){if(tour){S.spin=true;ct.autoRotate=true;spinLoop();}},1200);tour.t=setTimeout(function(){S.spin=false;ct.autoRotate=false;next();},6500);};next();};
  ['pointerdown','wheel'].forEach(function(ev){r.domElement.addEventListener(ev,function(){if(tour)stopTour();},{passive:true});});
  /* chụp ảnh 4K */
  $('bShot').onclick=function(){var W0=host.clientWidth,H0=host.clientHeight,pr=r.getPixelRatio(),k2=3840/W0;r.setPixelRatio(k2);r.setSize(W0,H0);
    var cv=document.createElement('canvas');cv.width=3840;cv.height=Math.round(H0*k2);var g=cv.getContext('2d'),grd=g.createLinearGradient(0,0,0,cv.height),P=TOD[S.tod].sky.match(/#[0-9a-f]{6}/gi);grd.addColorStop(0,P[0]);grd.addColorStop(.7,P[1]);grd.addColorStop(1,P[2]);g.fillStyle=grd;g.fillRect(0,0,cv.width,cv.height);
    render();g.drawImage(r.domElement,0,0,cv.width,cv.height);r.setPixelRatio(pr);r.setSize(W0,H0);render();
    var a=document.createElement('a');a.href=cv.toDataURL('image/png');a.download='CongTrinh3D_'+(S.solo||'toanbo')+'_'+S.tod+'.png';document.body.appendChild(a);a.click();a.remove();};
  /* chọn cấu kiện */
  var rc=new THREE.Raycaster(),down=null;
  function hit(cx,cy){var b=r.domElement.getBoundingClientRect();rc.setFromCamera(new THREE.Vector2((cx-b.left)/b.width*2-1,-(cy-b.top)/b.height*2+1),cam);
    var vs=(G.meshes||[]).filter(function(m){return m.visible;}),h=rc.intersectObjects(vs,false)[0];if(!h)return null;var me=h.object,e=G.TE[me.userData.m.o/3+h.faceIndex];return {e:e,p:h.point,m:me.userData.m};}
  function select(e){if(G.sel){bim.remove(G.sel);G.sel.geometry.dispose();G.sel=null;}S.sel=e;if(e<0){$('bInfo').innerHTML='Bấm vào một cấu kiện trên mô hình.';render();return;}
    var pts=[];G.meshes.forEach(function(me){var p=me.geometry.attributes.position.array,t0=me.userData.m.o/3;for(var t=0;t<p.length/9;t++)if(G.TE[t0+t]===e)for(var j=0;j<9;j++)pts.push(p[t*9+j]);});
    var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.computeVertexNormals();
    G.sel=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0xffc400,transparent:true,opacity:.55,depthTest:true,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,side:THREE.DoubleSide}));bim.add(G.sel);
    var el=BM.els[e],B=G.EB,o=e*6,dx=B[o+3]-B[o],dy=B[o+4]-B[o+1],dz=B[o+5]-B[o+2];
    var row=function(a,b){return '<tr><td style="color:var(--mute)">'+a+'</td><td>'+b+'</td></tr>';};
    $('bInfo').innerHTML='<table style="font-size:12.5px;width:100%">'+row('Hạng mục','<b>'+esc(GN[el[0]]||el[0])+'</b>')+row('Loại',esc(el[1]))+(el[2]?row('Family',esc(el[2])):'')+(el[3]?row('Type',esc(el[3])):'')+(el[4]&&el[4]!==el[3]?row('Tên',esc(el[4])):'')+row('ID Revit','<span class="num">'+el[5]+'</span>')+row('Mô hình',esc(el[6]))+
      row('Kích thước','<span class="num">'+vnf(Math.hypot(dx,dy),2)+' × '+vnf(dz,2)+' m</span> <span style="color:var(--mute)">(mặt bằng × cao)</span>')+row('Cao trình','<span class="num">'+vnf(B[o+2],2)+' … '+vnf(B[o+5],2)+'</span>')+
      row('Tâm X, Y','<span class="num">'+vnf((B[o+1]+B[o+4])/2+Cy,2)+', '+vnf((B[o]+B[o+3])/2+Cx,2)+'</span>')+'</table><button class="btn sm" id="bSelC" style="margin-top:6px">Bỏ chọn</button> <button class="btn sm" id="bSelF">Phóng tới</button>';
    $('bSelC').onclick=function(){select(-1);};$('bSelF').onclick=function(){var c=new THREE.Vector3((B[o]+B[o+3])/2,(B[o+1]+B[o+4])/2,(B[o+2]+B[o+5])/2),d=Math.max(12,Math.hypot(dx,dy,dz)*2.2),dir=cam.position.clone().sub(ct.target).normalize();
      var P0=cam.position.clone(),T0=ct.target.clone(),P1=c.clone().add(dir.multiplyScalar(d)),t0=performance.now();cancelAnimationFrame(anim);var st=function(t){var u=Math.min(1,(t-t0)/900),k=u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2;cam.position.lerpVectors(P0,P1,k);ct.target.lerpVectors(T0,c,k);ct.update();render();if(u<1)anim=requestAnimationFrame(st);};anim=requestAnimationFrame(st);};
    render();}
  r.domElement.addEventListener('pointerdown',function(e){down=[e.clientX,e.clientY];});
  
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!G.dead&&$('v-ct3d').classList.contains('on')){stopTour();}});
  var hraf=0,hv=null;r.domElement.addEventListener('pointermove',function(e){if(e.buttons){tip.hidden=true;return;}hv=[e.clientX,e.clientY];if(!hraf)hraf=requestAnimationFrame(function(){hraf=0;if(!hv)return;var h=hit(hv[0],hv[1]);if(!h){tip.hidden=true;return;}var el=BM.els[h.e];
    tip.innerHTML='<b>'+esc(el[3]||el[4]||el[1])+'</b><br><span style="opacity:.8">'+esc(GN[el[0]]||el[0])+' · '+esc(h.m.m)+'</span><br>X = '+vnf(h.p.y+Cy,2)+'<br>Y = '+vnf(h.p.x+Cx,2)+'<br>Z = '+vnf(h.p.z,2)+' m';
    var b=host.getBoundingClientRect(),x=hv[0]-b.left+14,y=hv[1]-b.top+14;tip.hidden=false;if(x+tip.offsetWidth>b.width-6)x=hv[0]-b.left-tip.offsetWidth-10;if(y+tip.offsetHeight>b.height-6)y=hv[1]-b.top-tip.offsetHeight-10;tip.style.left=x+'px';tip.style.top=y+'px';});});
  r.domElement.addEventListener('pointerleave',function(){hv=null;tip.hidden=true;});
  /* bối cảnh: địa hình 2026 và mặt nước hồ */
  function ctx(){if(!T26)return Promise.resolve(null);if(G.ctx)return G.ctx;G.ctx=Promise.all([decodeTerrain(T26),Promise.resolve(null)]).then(function(AA){var D=AA[0],KB=AA[1],KH=function(i){return KB?(KB[i>>3]>>(7-(i&7)))&1:0;};var T=T26,nx=T.nx,ny=T.ny,dx=T.dx,s=2,mx=Math.floor((nx-1)/s)+1,my=Math.floor((ny-1)/s)+1,M=mx*my,pos=new Float32Array(M*3),uv=new Float32Array(M*2),ok=new Uint8Array(M);
      for(var j=0;j<my;j++)for(var c=0;c<mx;c++){var k=j*mx+c,i=j*s*nx+c*s,z=D.Z[i];ok[k]=z===z&&!KH(i)?1:0;pos[k*3]=T.E0+c*s*dx-Cx;pos[k*3+1]=T.N0-j*s*dx-Cy;pos[k*3+2]=(z===z?z:T.zmin);uv[k*2]=(c*s+.5)/nx;uv[k*2+1]=1-(j*s+.5)/ny;}
      var idx=[];for(j=0;j<my-1;j++)for(c=0;c<mx-1;c++){var a=j*mx+c,b=a+1,d=a+mx,e=d+1;if(ok[a]&&ok[d]&&ok[b])idx.push(a,d,b);if(ok[b]&&ok[d]&&ok[e])idx.push(b,d,e);}
      var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx),1));g.computeVertexNormals();
      var tex=new THREE.TextureLoader().load('data:image/jpeg;base64,'+T.rgb,render);tex.colorSpace=THREE.SRGBColorSpace;
      var tm=new THREE.Mesh(g,new THREE.MeshLambertMaterial({map:tex,color:0xffffff}));
      /* mặt nước: loang trong lòng hồ */
      var HB=null;return (T.ho?gunzip(T.ho):Promise.resolve(null)).then(function(hb){var N=nx*ny,HO=new Uint8Array(N);for(var i=0;i<N;i++)HO[i]=hb?(hb[i>>3]>>(7-(i&7)))&1:1;
        var seed=-1;for(i=0;i<N;i++)if(D.S[i]===1&&(seed<0||D.Z[i]<D.Z[seed]))seed=i;
        var WS=[[0,[150,215,215,120]],[2,[95,185,205,160]],[5,[50,145,190,190]],[10,[25,95,160,215]],[15,[14,62,125,232]],[20,[8,38,92,242]]],WC=function(d){if(d<=0)return WS[0][1];for(var k=1;k<WS.length;k++)if(d<=WS[k][0]){var t=(d-WS[k-1][0])/(WS[k][0]-WS[k-1][0]),A=WS[k-1][1],B=WS[k][1];return [A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,A[2]+(B[2]-A[2])*t,A[3]+(B[3]-A[3])*t];}return WS[WS.length-1][1];};
        var mcv=document.createElement('canvas');mcv.width=nx;mcv.height=ny;var mg=mcv.getContext('2d'),im=mg.createImageData(nx,ny),mtex=new THREE.CanvasTexture(mcv);mtex.colorSpace=THREE.SRGBColorSpace;var mask=new Uint8Array(N),qq=new Int32Array(N);
        var wm=new THREE.Mesh(new THREE.PlaneGeometry(nx*dx,ny*dx),new THREE.MeshPhongMaterial({color:0xffffff,map:mtex,transparent:true,depthWrite:false,shininess:90,specular:0x6f8fa8,side:THREE.DoubleSide}));
        wm.position.set(T.E0-dx/2+nx*dx/2-Cx,T.N0+dx/2-ny*dx/2-Cy,0);
        var flood=function(z0){mask.fill(0);var h=0,t=0,F=0,Vv=0,tr=T.cao_trinh_tran||1e9;if(seed>=0&&D.Z[seed]<z0){qq[t++]=seed;mask[seed]=1;}while(h<t){var i=qq[h++],c=i%nx,nb=[c>0?i-1:-1,c<nx-1?i+1:-1,i-nx,i+nx];F++;Vv+=z0-D.Z[i];for(var k=0;k<4;k++){var q=nb[k];if(q<0||q>=N||mask[q])continue;var zq=D.Z[q];if(zq===zq&&zq<z0&&(HO[q]||z0>tr)){mask[q]=1;qq[t++]=q;}}}
          var P=im.data;for(i=0;i<N;i++){var o=i*4;if(!mask[i]){P[o+3]=0;continue;}var cc=WC(z0-D.Z[i]);P[o]=cc[0];P[o+1]=cc[1];P[o+2]=cc[2];P[o+3]=cc[3];}mg.putImageData(im,0,0);mtex.needsUpdate=true;wm.position.z=z0;
          var e1=$('bF'),e2=$('bW');if(e1){e1.innerHTML=vnf(F*dx*dx/1e6,3)+' km²';e2.innerHTML=vnf(Vv*dx*dx/1e6,2)+' tr. m³';}};
        flood(S.wl);return {tm:tm,wm:wm,flood:flood,zAt:function(x,y){var c=Math.round((x+Cx-T.E0)/dx),rr=Math.round((T.N0-(y+Cy))/dx);if(c<0||rr<0||c>=nx||rr>=ny)return NaN;return D.Z[rr*nx+c];},wetAt:function(x,y){var c=Math.round((x+Cx-T.E0)/dx),rr=Math.round((T.N0-(y+Cy))/dx);if(c<0||rr<0||c>=nx||rr>=ny)return 0;return mask[rr*nx+c];}};});});return G.ctx;}
  /* ---------- dòng chảy qua tràn (khi mực nước hồ vượt ngưỡng tràn) ---------- */
  var FL=(function(){var D=BM.flow;if(!D)return null;var g=9.81,ST=D.st,zs=D.z_nguong;
    var grp=new THREE.Group();grp.visible=false;sc.add(grp);
    /* vân dòng chảy */
    var cv=document.createElement('canvas');cv.width=64;cv.height=256;var x=cv.getContext('2d');x.fillStyle='#4a9bcf';x.fillRect(0,0,64,256);
    for(var i=0;i<220;i++){var a=Math.random()*0.55+0.2;x.strokeStyle='rgba(230,245,255,'+a+')';x.lineWidth=Math.random()*1.6+0.4;var px=Math.random()*64,py=Math.random()*256,L=Math.random()*40+12;x.beginPath();x.moveTo(px,py);x.lineTo(px+(Math.random()-.5)*3,py+L);x.stroke();}
    var tex=new THREE.CanvasTexture(cv);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.colorSpace=THREE.SRGBColorSpace;
    var mat=new THREE.MeshPhongMaterial({map:tex,color:0xd8ecff,transparent:true,opacity:.88,shininess:80,specular:0x9fc4e0,side:THREE.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
    /* nội suy các mặt cắt dọc tràn, bước ~1 m */
    var P=[];for(var k=0;k<ST.length-1;k++){var a0=ST[k],a1=ST[k+1],cx0=(a0[0]+a0[2])/2,cy0=(a0[1]+a0[3])/2,cx1=(a1[0]+a1[2])/2,cy1=(a1[1]+a1[3])/2,n=Math.max(1,Math.round(Math.hypot(cx1-cx0,cy1-cy0)));
      for(var j=0;j<n;j++){var u=j/n;P.push([a0[0]+(a1[0]-a0[0])*u,a0[1]+(a1[1]-a0[1])*u,a0[2]+(a1[2]-a0[2])*u,a0[3]+(a1[3]-a0[3])*u,a0[4]+(a1[4]-a0[4])*u,k]);}}
    P.push(ST[ST.length-1].concat([ST.length-2]));
    var s=[0];for(var i=1;i<P.length;i++){var c0=[(P[i-1][0]+P[i-1][2])/2,(P[i-1][1]+P[i-1][3])/2],c1=[(P[i][0]+P[i][2])/2,(P[i][1]+P[i][3])/2];s.push(s[i-1]+Math.hypot(c1[0]-c0[0],c1[1]-c0[1]));}
    var n=P.length,pos=new Float32Array(n*2*3),uv=new Float32Array(n*2*2),idx=[];
    for(i=0;i<n-1;i++){var a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}
    for(i=0;i<n;i++){var w=Math.hypot(P[i][2]-P[i][0],P[i][3]-P[i][1]);uv[i*4]=0;uv[i*4+1]=s[i]/10;uv[i*4+2]=w/10;uv[i*4+3]=s[i]/10;}
    var geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));geo.setIndex(idx);
    var sheet=new THREE.Mesh(geo,mat);sheet.renderOrder=3;grp.add(sheet);
    /* tia nước ở mũi phun */
    var NJ=900,jp=new Float32Array(NJ*3),jt=new Float32Array(NJ),jo=new Float32Array(NJ*2);for(i=0;i<NJ;i++){jt[i]=Math.random();jo[i*2]=Math.random()-.5;jo[i*2+1]=Math.random()-.5;}
    var jg=new THREE.BufferGeometry();jg.setAttribute('position',new THREE.BufferAttribute(jp,3));
    var dot=document.createElement('canvas');dot.width=dot.height=32;var dx2=dot.getContext('2d'),gr=dx2.createRadialGradient(16,16,0,16,16,16);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(1,'rgba(255,255,255,0)');dx2.fillStyle=gr;dx2.fillRect(0,0,32,32);
    var jet=new THREE.Points(jg,new THREE.PointsMaterial({size:1.6,map:new THREE.CanvasTexture(dot),color:0xe8f4ff,transparent:true,opacity:.8,depthWrite:false,sizeAttenuation:true}));grp.add(jet);
    var lp=P[n-1],lc=[(lp[0]+lp[2])/2,(lp[1]+lp[3])/2],pp=P[n-12],pc=[(pp[0]+pp[2])/2,(pp[1]+pp[3])/2],dir=[lc[0]-pc[0],lc[1]-pc[1]],dl=Math.hypot(dir[0],dir[1]);dir=[dir[0]/dl,dir[1]/dl];
    var side=[lp[2]-lp[0],lp[3]-lp[1]],ang=(D.mui_phun_goc||13)*Math.PI/180;
    var st={on:false,Q:0,v0:0,raf:0,t0:0,last:0};var s1a=0,s1b=0;for(var j0=0;j0<n;j0++){if(P[j0][5]===1&&!s1a)s1a=s[j0];if(P[j0][5]===2){s1b=s[j0];break;}}
    function build(wl){var zn=D.nguong||zs,H=wl-zn,dzg=zs-zn;wl=wl+dzg;if(H<=0.005){st.on=false;st.Q=0;return;}
      var B=D.B||40,q=(D.m||0.36)*Math.sqrt(2*g)*Math.pow(H,1.5),Q=q*B,hc=Math.cbrt(q*q/g);st.Q=Q;st.on=true;
      for(var i=0;i<n;i++){var p=P[i],w=Math.hypot(p[2]-p[0],p[3]-p[1]),zf=p[4],k=p[5],ql=Q/w,h;
        if(k===0)h=H;                                  /* kênh dẫn vào: mặt nước ngang mực hồ */
        else if(k===1){var u=(s[i]-s1a)/Math.max(1,s1b-s1a);h=H+(hc-H)*Math.min(1,Math.max(0,u));} /* qua ngưỡng */
        else{var v=0.88*Math.sqrt(2*g*Math.max(0.3,wl-zf));h=Math.max(0.12,Math.min(hc,ql/v));}
        var z=zf+h+0.03;pos[i*6]=p[0];pos[i*6+1]=p[1];pos[i*6+2]=z;pos[i*6+3]=p[2];pos[i*6+4]=p[3];pos[i*6+5]=z;}
      geo.attributes.position.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();
      st.v0=0.88*Math.sqrt(2*g*Math.max(0.5,wl-lp[4]));st.hj=Math.max(0.12,Q/Math.hypot(side[0],side[1])/st.v0);}
    function jetStep(dt){var v0=st.v0,vh=v0*Math.cos(ang),vz=v0*Math.sin(ang),T=(vz+Math.sqrt(vz*vz+2*g*Math.max(1,lp[4]-23.5)))/g;
      for(var i=0;i<NJ;i++){jt[i]+=dt/T*(0.9+0.2*Math.abs(jo[i*2]));if(jt[i]>1)jt[i]-=1;var t=jt[i]*T,sp=1+t*0.18,
        o=jo[i*2]*sp,e=jo[i*2+1]*st.hj*1.6*sp;
        jp[i*3]=lc[0]+dir[0]*vh*t+side[0]*o;jp[i*3+1]=lc[1]+dir[1]*vh*t+side[1]*o;jp[i*3+2]=lp[4]+0.15+vz*t-g*t*t/2+e;}
      jg.attributes.position.needsUpdate=true;jg.computeBoundingSphere();}
    function loop(ts){st.raf=0;if(!grp.visible||G.dead||!$('v-ct3d').classList.contains('on')){return;}var dt=st.last?Math.min(0.05,(ts-st.last)/1000):0.016;st.last=ts;
      tex.offset.y-=dt*Math.min(2.2,0.25+st.v0/8);jetStep(dt);render();st.raf=requestAnimationFrame(loop);}
    function update(wl,show){build(wl);grp.visible=!!(show&&st.on);var e=$('bQ');if(e)e.innerHTML=st.on?vnf(st.Q,1)+' m³/s':'0 <span style="font-size:12px;color:var(--mute)">(dưới ngưỡng tràn +'+vnf(D.nguong||zs,2)+')</span>';
      if(grp.visible&&!st.raf){st.last=0;st.raf=requestAnimationFrame(loop);}render();}
    document.addEventListener('visibilitychange',function(){if(!document.hidden&&grp.visible&&!st.raf){st.last=0;st.raf=requestAnimationFrame(loop);}});
    return {update:update,kick:function(){if(grp.visible&&!st.raf){st.last=0;st.raf=requestAnimationFrame(loop);}}};})();
  var flowVis=function(){return S.water&&(!S.solo||S.solo==='tran');};

  function applyCtx(){ctx().then(function(X){if(!X||G.dead)return;G.X=X;if(!X.tm.parent){sc.add(X.tm);sc.add(X.wm);}X.tm.visible=S.terr&&!S.solo;X.wm.visible=S.water&&!S.solo;G.grid.visible=!(S.terr&&!S.solo);if(FL)FL.update(S.wl,flowVis());render();});}
  
  $('bTer').onchange=function(){S.terr=this.checked;applyCtx();};$('bWat').onchange=function(){S.water=this.checked;applyCtx();};
  var wt=0;$('bWl').oninput=function(){S.wl=+this.value;$('bWlv').textContent=vnf(S.wl,2);clearTimeout(wt);wt=setTimeout(function(){ctx().then(function(X){if(X){X.flood(S.wl);render();}});if(FL)FL.update(S.wl,flowVis());if(G.cutRedraw)G.cutRedraw();},40);};
  if(T26)applyCtx();else{$('bTer').disabled=true;$('bWat').disabled=true;$('bWl').disabled=true;}
  G.dispose=function(){G.dead=true;};
  return G;
}

/* VN-2000 / TM-3 107°45′ <-> WGS84 (7 tham số Bộ TN&MT) */
var VN2K=(function(){var a=6378137,f=1/298.257223563,e2=f*(2-f),ep2=e2/(1-e2),L0=107.75*Math.PI/180,K0=0.9999,FE=500000,r=Math.PI/180/3600,
  P=[-191.90441429,-39.30318279,-111.45032835,-0.00928836*r,0.01975479*r,-0.00427372*r,0.252906278e-6];
  function mer(l){return a*((1-e2/4-3*e2*e2/64-5*e2*e2*e2/256)*l-(3*e2/8+3*e2*e2/32+45*e2*e2*e2/1024)*Math.sin(2*l)+(15*e2*e2/256+45*e2*e2*e2/1024)*Math.sin(4*l)-(35*e2*e2*e2/3072)*Math.sin(6*l));}
  function fwd(lat,lon){var la=lat*Math.PI/180,lo=lon*Math.PI/180,N=a/Math.sqrt(1-e2*Math.sin(la)*Math.sin(la)),X=N*Math.cos(la)*Math.cos(lo),Y=N*Math.cos(la)*Math.sin(lo),Z=N*(1-e2)*Math.sin(la);
    var tx=-P[0],ty=-P[1],tz=-P[2],rx=-P[3],ry=-P[4],rz=-P[5],s=-P[6],X2=tx+(1+s)*(X-rz*Y+ry*Z),Y2=ty+(1+s)*(rz*X+Y-rx*Z),Z2=tz+(1+s)*(-ry*X+rx*Y+Z);
    var lo2=Math.atan2(Y2,X2),p=Math.hypot(X2,Y2),la2=Math.atan2(Z2,p*(1-e2));for(var k=0;k<6;k++){var Nn=a/Math.sqrt(1-e2*Math.sin(la2)*Math.sin(la2)),h=p/Math.cos(la2)-Nn;la2=Math.atan2(Z2,p*(1-e2*Nn/(Nn+h)));}
    var N3=a/Math.sqrt(1-e2*Math.sin(la2)*Math.sin(la2)),T=Math.tan(la2)*Math.tan(la2),C=ep2*Math.cos(la2)*Math.cos(la2),A=(lo2-L0)*Math.cos(la2);
    return {E:K0*N3*(A+(1-T+C)*A*A*A/6+(5-18*T+T*T+72*C-58*ep2)*Math.pow(A,5)/120)+FE,N:K0*(mer(la2)+N3*Math.tan(la2)*(A*A/2+(5-T+9*C+4*C*C)*Math.pow(A,4)/24+(61-58*T+T*T+600*C-330*ep2)*Math.pow(A,6)/720))};}
  return {fwd:fwd};})();
function mapTerrain(map,TR,GL){var M=TR.map;if(!M)return;
  var vnf=function(x,n){return x.toFixed(n).replace('.',',');};
  var ovA=L.imageOverlay('data:image/webp;base64,'+M.anh,M.bounds,{opacity:1}),ovC=L.imageOverlay('data:image/webp;base64,'+M.cao,M.bounds,{opacity:0.85});
  ovA.addTo(map);map.fitBounds(M.bounds);
  var L_=[{k:'anh',ten:TR.ten+' – ảnh màu',o:ovA,on:true},{k:'cao',ten:TR.ten+' – cao độ, đồng mức 5 m',o:ovC,on:false}];
  $('lyrs').innerHTML='<div class="lyh">Địa hình</div>'+L_.map(function(l,i){return '<div class="lyr"><input type="checkbox" data-i="'+i+'"'+(l.on?' checked':'')+'><span>'+esc(l.ten)+'</span><span class="note num" data-v="'+i+'">'+Math.round(l.o.options.opacity*100)+'%</span><input type="range" min="0" max="100" value="'+Math.round(l.o.options.opacity*100)+'" data-o="'+i+'" aria-label="Độ đục"></div>';}).join('')+
    '<div class="lyh">Nền</div><div style="font-size:12px;color:var(--mute)">Chọn ảnh vệ tinh / OpenStreetMap ở nút "Nền bản đồ" góc phải.</div>';
  $('lyrs').querySelectorAll('input[type=checkbox]').forEach(function(c){c.onchange=function(){var l=L_[+c.dataset.i];if(c.checked)l.o.addTo(map);else map.removeLayer(l.o);};});
  $('lyrs').querySelectorAll('input[type=range]').forEach(function(s){s.oninput=function(){var l=L_[+s.dataset.o];l.o.setOpacity(s.value/100);$('lyrs').querySelector('[data-v="'+s.dataset.o+'"]').textContent=s.value+'%';};});
  /* đọc X, Y, Z */
  var box=L.control({position:'bottomleft'});box.onAdd=function(){var d=L.DomUtil.create('div');d.style.cssText='background:rgba(18,28,40,.88);color:#fff;border-radius:6px;padding:5px 9px;font:12px/1.45 ui-monospace,Consolas,monospace;pointer-events:none;min-width:170px';d.innerHTML='Rê chuột trên bản đồ';return d;};box.addTo(map);var bx=box.getContainer();
  var D=null;decodeTerrain(TR).then(function(r){D=r;});
  var zAt=function(E,N){if(!D)return NaN;var c=(E-TR.E0)/TR.dx,j=(TR.N0-N)/TR.dx,c0=Math.floor(c),j0=Math.floor(j);if(c0<0||j0<0||c0>=TR.nx-1||j0>=TR.ny-1)return NaN;var i=j0*TR.nx+c0,Z=D.Z,a=Z[i],b=Z[i+1],d=Z[i+TR.nx],e=Z[i+TR.nx+1],u=c-c0,v=j-j0;if(a!==a||b!==b||d!==d||e!==e)return Z[Math.round(j)*TR.nx+Math.round(c)];return a*(1-u)*(1-v)+b*u*(1-v)+d*(1-u)*v+e*u*v;};
  var txt=function(ll){var p=VN2K.fwd(ll.lat,ll.lng),z=zAt(p.E,p.N);return 'X = '+vnf(p.N,2)+'<br>Y = '+vnf(p.E,2)+'<br>Z = '+(z===z?'<b>'+vnf(z,2)+' m</b>':'—');};
  map.on('mousemove',function(e){bx.innerHTML=txt(e.latlng);});
  map.on('click',function(e){L.popup().setLatLng(e.latlng).setContent('<div style="font:12px/1.5 ui-monospace,Consolas,monospace">'+txt(e.latlng)+'<br><span style="color:#777">'+esc(TR.ten)+' · VN-2000</span></div>').openOn(map);});
}

/* ---------- chế độ mẫu trống: chạy khi lõi dữ liệu chưa có công trình ---------- */
function hasData(C){try{return !!(C&&C.lv&&C.lv.MNDBT!=null&&C.v02&&C.v02.zfv&&C.v02.zfv.Z&&C.v02.zfv.Z.length>1&&C.v02.mn&&C.v02.gis);}catch(e){return false;}}
function blank(C){
  var TRS=C.terrains||(C.terrain?[C.terrain]:[]);
  var E=function(t){return '<div class="empty">'+(t||'Chưa có dữ liệu')+'</div>';};
  var set=function(id,h){var e=$(id);if(e)e.innerHTML=h;};
  var nm=C.name||'Digital Twin',ten=C.ten||'Chưa nạp công trình';
  $('appname').textContent=nm;$('tenho').textContent=C.name_en||C.ten||'Chưa nạp công trình';$('tbten').textContent=ten;
  $('subt').innerHTML=TRS.length?'':'Mẫu trống v'+(C.ver||'')+' · <span class="chip none">Chưa có dữ liệu</span>';
  $('foot').textContent=TRS.length?(nm+' · '+(C.name_en||'Digital Twin')):'Digital Twin hồ chứa · bản mẫu trống. Nạp dữ liệu công trình vào khối <script id="core"> để kích hoạt các chức năng.';
  var eb=$('emptybar');eb.hidden=!!TRS.length;eb.innerHTML='<b>Chưa nạp dữ liệu công trình.</b> Giao diện đang ở chế độ mẫu trống: các bảng, biểu đồ, bản đồ và cảnh 3D sẽ hiện khi có đặc trưng hồ, quan hệ Z–F–V, chuỗi mực nước và lớp GIS.';
  if(TRS.length){eb.innerHTML='<b>Đã nạp: '+TRS.map(function(t){return esc(t.ten);}).join(', ')+' (UAV + đo sâu lòng hồ).</b> Chưa nạp: đặc trưng hồ, quan hệ Z–F–V, chuỗi mực nước, công trình đầu mối. Xem ở <b>Công trình → Địa hình 3D</b>.';}
  function emptyChart(id,t){var cv=$(id);if(!cv||!cv.offsetParent)return;var o=setupB(cv),x=o.x;x.clearRect(0,0,o.w,o.h);x.strokeStyle=cssB('--line');x.setLineDash([5,4]);x.strokeRect(1,1,o.w-2,o.h-2);x.setLineDash([]);x.fillStyle=cssB('--mute');x.font='13px system-ui';x.textAlign='center';x.fillText(t,o.w/2,o.h/2);x.textAlign='start';}
  function setupB(cv){var r=cv.getBoundingClientRect(),d=window.devicePixelRatio||1;cv.width=Math.max(10,r.width*d);cv.height=Math.max(10,r.height*d);var x=cv.getContext('2d');x.setTransform(d,0,0,d,0,0);return {x:x,w:r.width,h:r.height};}
  function cssB(v){return getComputedStyle(document.documentElement).getPropertyValue(v).trim();}
  function charts(){emptyChart('chZ','Chưa có dữ liệu mực nước – lưu lượng');emptyChart('chMN','Chưa có chuỗi mực nước thực đo');emptyChart('chEra','Chưa có chuỗi mưa');}
  /* Dữ liệu */
  set('tp','<tr><td>'+E('Chưa kiểm kê thành phần hồ chứa')+'</td></tr>');set('thieu','');
  set('dt',TRS.length?'<tr><th>Lớp</th><th>Nguồn và cách xử lý</th></tr>'+TRS.map(function(t){return t.nguon.map(function(s){return '<tr><td>'+esc(t.ten)+' · '+esc(s.k)+'</td><td>'+(s.f?'<b>'+esc(s.f)+'</b> · ':'')+esc(s.ghi)+'</td></tr>';}).join('');}).join(''):'<tr><td>'+E('Chưa có đặc trưng hồ')+'</td></tr>');set('ts','<tr><td>'+E('Chưa có thông số')+'</td></tr>');
  set('kt','<tr><td>'+E('Chưa có kết quả kiểm tra mô hình')+'</td></tr>');set('inv','<tr><td>'+E('Chưa có danh mục dữ liệu')+'</td></tr>');$('fpr').disabled=true;
  set('mat','<tr><th>Mức</th><th>Nội dung</th></tr>'+[['1','Mô tả: hình học, đặc trưng công trình'],['2','Thông tin: số liệu đo, hồ sơ gắn vào mô hình'],['3','Mô phỏng: điều tiết, kịch bản'],['4','Kết nối: quan trắc, SCADA thời gian thực'],['5','Tự chủ (không áp dụng)']].map(function(r){return '<tr><td>'+r[0]+'</td><td>'+r[1]+'</td></tr>';}).join('')+'<tr><td colspan="2" class="note">Hiện tại: chưa có dữ liệu (mức 0).</td></tr>');
  set('mt','<tr><td>'+E('Chưa có mục nào')+'</td></tr>');$('mtN').textContent='(0)';
  /* Hạ du */
  $('hdtitle').textContent=ten;$('hdmn').textContent='—';$('hdrain').textContent='—';
  /* Công trình */
  set('st3',E('Chưa có Z–F–V'));set('pick','Chưa nạp địa hình hoặc mô hình BIM.');set('n3','');
  set('lyrs',E('Chưa có lớp dữ liệu công trình'));if(TRS.some(function(t){return t.map;}))$('gwR').hidden=true;set('gwst','');set('crsband','Hiển thị WGS84 (EPSG:4326). Nền © Esri, © OpenStreetMap.');
  $('gwzv').textContent='—';['gwz','gwzp'].forEach(function(id){$(id).disabled=true;});
  document.querySelectorAll('#gtools button,#goto button,#solo button,#m3seg button,#secOpen,#snap4k,#cgOpen').forEach(function(b){b.disabled=true;});
  document.querySelectorAll('#v-antoan input').forEach(function(i){i.disabled=true;});
  $('secCard').hidden=true;$('gprofc').hidden=true;
  /* bản đồ nền */
  var map=null,GL_OV=null;
  function initMap(){if(map)return;var o=C.origin&&C.origin.length===2?C.origin:[16.0,107.6];map=L.map('map',{zoomControl:true}).setView(o,C.origin?14:6);
    var esri=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,attribution:'© Esri'}),
        osm=L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'});
    esri.addTo(map);(function(){var nt=L.control({position:'topright'});nt.onAdd=function(){var d=L.DomUtil.create('div');d.style.cssText='background:#fff3d6;color:#6b4600;border:1px solid #e0b860;border-radius:6px;padding:6px 10px;font-size:12px;max-width:300px;display:none';d.innerHTML='<b>Chưa tải được bản đồ nền.</b><br>Ảnh vệ tinh/OpenStreetMap cần kết nối Internet. Hãy mở file bằng Chrome hoặc Edge trên máy có mạng (khung xem trước trong ứng dụng có thể chặn tải ảnh nền). Lớp địa hình vẫn hiển thị bình thường.';return d;};nt.addTo(map);var el=nt.getContainer(),ok=false,err=0;
      [esri,osm].forEach(function(t){t.on('tileload',function(){ok=true;el.style.display='none';});t.on('tileerror',function(){err++;if(!ok&&err>3)el.style.display='block';});});
      setTimeout(function(){if(!ok)el.style.display='block';},6000);})();var T23=TRS.filter(function(t){return t.map;})[0];if(T23){mapTerrain(map,T23);}else if(C.origin){map.setView(C.origin,14);}L.control.layers({'Ảnh vệ tinh Esri':esri,'OpenStreetMap':osm},{},{position:'topright'}).addTo(map);L.control.scale({imperial:false}).addTo(map);
    var g=$('gread');map.on('mousemove',function(e){g.textContent='WGS84 '+e.latlng.lat.toFixed(6)+', '+e.latlng.lng.toFixed(6)+' · cao độ: chưa có DEM';});}
  /* cảnh 3D trống */
  var T={};
  function init3D(){if(T.r||T.ter)return;if(TRS.length){var card=document.querySelector('#v-antoan .g3d>.card');Array.prototype.forEach.call(card.children,function(e){e.hidden=true;});var pn=document.createElement('div');card.appendChild(pn);setupSplit();
      var cur=-1,mk=function(i){var keep=null;if(T.ter){keep=T.ter.state();T.ter.dispose();if((TRS[cur].nhom||'')!==(TRS[i].nhom||'')){delete keep.cam;delete keep.tgt;keep.st.step=TRS[i].dx<1?2:2;}}cur=i;T.ter=terrain3D(TRS[i],$('three'),pn,{list:TRS,idx:i,ref:TRS[0],keep:keep,onYear:mk});};var d0=0;TRS.forEach(function(t,i){if(t.id==='2026')d0=i;});if(window._goTer!=null){d0=window._goTer;window._goTer=null;}mk(d0);T.mk=mk;return;}var el=$('three'),W=el.clientWidth,H=el.clientHeight;
    var r=new THREE.WebGLRenderer({antialias:true,alpha:true});r.setPixelRatio(window.devicePixelRatio||1);r.setSize(W,H);el.insertBefore(r.domElement,el.firstChild);
    var sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(45,W/H,1,20000);cam.position.set(600,-900,600);cam.up.set(0,0,1);
    var grid=new THREE.GridHelper(2000,40,0x5d6863,0xa9b2ae);grid.rotation.x=Math.PI/2;sc.add(grid);sc.add(new THREE.AxesHelper(150));
    var ct=new window.OrbitControls(cam,r.domElement);ct.addEventListener('change',function(){r.render(sc,cam);});
    T={r:r,sc:sc,cam:cam,ct:ct};r.render(sc,cam);var h=$('hud3');h.hidden=false;h.textContent='Cảnh 3D trống – chưa nạp địa hình, mặt nước và mô hình công trình.';}
  function resize3D(){if(T.ter){T.ter.resize();return;}if(!T.r)return;var el=$('three'),W=el.clientWidth,H=el.clientHeight;T.cam.aspect=W/H;T.cam.updateProjectionMatrix();T.r.setSize(W,H);T.r.render(T.sc,T.cam);}
  window.addEventListener('resize',function(){resize3D();charts();if(T.bim)T.bim.resize();});
  /* khung điều khiển màn 3D: kéo để đổi độ rộng, mũi tên để ẩn/hiện */
  function setupSplit(sel,rz,pk){sel=sel||'#v-antoan .g3d';rz=rz||resize3D;pk=pk||'dtPanel';var g=document.querySelector(sel);if(!g||g.dataset.sp)return;g.dataset.sp=1;var card=g.querySelector('.card');
    var hd=document.createElement('div');hd.className='sph';hd.title='Kéo để đổi độ rộng';hd.innerHTML='<button type="button" class="spb" title="Ẩn khung điều khiển" aria-label="Ẩn hoặc hiện khung điều khiển">▶</button>';g.insertBefore(hd,card);
    var W=330,hid=false;try{W=+localStorage.getItem(pk+'W')||330;hid=localStorage.getItem(pk+'Hid')==='1';}catch(e){}
    var apply=function(){g.style.gridTemplateColumns='minmax(0,1fr) 14px '+(hid?'0px':W+'px');card.style.display=hid?'none':'';hd.querySelector('.spb').textContent=hid?'◀':'▶';hd.querySelector('.spb').title=hid?'Hiện khung điều khiển':'Ẩn khung điều khiển';try{localStorage.setItem(pk+'W',W);localStorage.setItem(pk+'Hid',hid?'1':'0');}catch(e){}rz();};
    hd.querySelector('.spb').onclick=function(e){e.stopPropagation();hid=!hid;apply();};
    hd.addEventListener('pointerdown',function(e){if(e.target.closest('.spb'))return;e.preventDefault();var x0=e.clientX,w0=hid?0:W;hd.setPointerCapture(e.pointerId);hd.classList.add('on');
      var mv=function(ev){var w=w0+(x0-ev.clientX);if(w<120){hid=true;}else{hid=false;W=Math.max(240,Math.min(Math.round(window.innerWidth*0.6),w));}apply();};
      var up=function(){hd.removeEventListener('pointermove',mv);hd.removeEventListener('pointerup',up);hd.classList.remove('on');};
      hd.addEventListener('pointermove',mv);hd.addEventListener('pointerup',up);});
    hd.addEventListener('dblclick',function(){hid=false;W=330;apply();});
    apply();}
  /* điều hướng */
  function show(v){document.querySelectorAll('nav.tabs button[data-v]').forEach(function(b){b.setAttribute('aria-selected',String(b.dataset.v===v||(b.dataset.g==='ct'&&(v==='webgis'||v==='ct3d'))||(b.dataset.g==='dh'&&v==='mophonglu')));});
    document.querySelectorAll('.view').forEach(function(s){s.classList.toggle('on',s.id==='v-'+v);});var ct=v==='antoan'||v==='webgis'||v==='ct3d';if(ct)window._ctLast=v;
    $('pgT').textContent=ct?'Công trình':v==='dulieu'?'Dữ liệu & độ tin cậy':v==='hadu'?'Cổng hạ du':(v==='mucnuoc'||v==='mophonglu')?'Điều hành':'Giới thiệu';$('ctSeg').hidden=!ct;
    document.querySelectorAll('#ctSeg button').forEach(function(b){b.classList.toggle('on',b.dataset.c===v);});if($('wbar'))$('wbar').hidden=true;
    if(v==='webgis'){initMap();setTimeout(function(){map.invalidateSize();},50);}
    if(v==='ct3d'&&C.bim){if(!T.bim){$('bimEmpty').hidden=true;setupSplit('#v-ct3d .g3d',function(){if(T.bim)T.bim.resize();},'dtBim');T.bim=bim3D(C,$('bim3'),$('bimPanel'));}setTimeout(function(){T.bim.resize();},50);}
    if(v==='antoan'){init3D();if(window._goTer!=null&&T.mk&&T.ter){var gi=window._goTer;window._goTer=null;T.mk(gi);}else window._goTer=null;setTimeout(resize3D,50);}
    
    if(v==='mucnuoc'&&window.mnShow)window.mnShow();if(v==='mophonglu'&&window.flShow)window.flShow();
    try{history.replaceState(null,'','#'+v);}catch(e){}}
  document.querySelectorAll('nav.tabs button[data-v]').forEach(function(b){b.onclick=function(){show(b.dataset.g==='ct'?(window._ctLast||'antoan'):b.dataset.g==='dh'?'mucnuoc':b.dataset.v);};});
  document.querySelectorAll('#ctSeg button').forEach(function(b){b.onclick=function(){show(b.dataset.c);};});
  $('theme').onclick=function(){var r=document.documentElement;r.setAttribute('data-theme',r.getAttribute('data-theme')==='dark'?'light':'dark');charts();};
  (function(){var d=$('mtDrawer'),cl=function(){d.hidden=true;};$('sbMt').onclick=$('mtOpen').onclick=function(){d.hidden=false;$('mtClose').focus();};$('mtClose').onclick=cl;document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!d.hidden)cl();});})();
  (function(){var g=$('gpMin');if(g)g.onclick=function(){var m=document.querySelector('#v-webgis .gpanel').classList.toggle('min');g.textContent=m?'+':'−';};})();
  /* Giới thiệu */
  (function(){var g=$('gt');if(!g)return;var dd=TRS.filter(function(t){return t.id==='2026';})[0]||TRS[TRS.length-1];
    var fmt=function(x){return String(x).replace('.',',');};
    var rows=TRS.map(function(t,i){var f=(t.nguon||[])[0]||{};return '<tr><td><b>'+esc(t.ten)+'</b></td><td>'+esc(f.f||'')+'</td><td class="n num">'+fmt(t.dx)+' m</td><td class="n num">'+fmt(t.zmin.toFixed(1))+' … '+fmt(t.zmax.toFixed(1))+'</td><td><button class="btn sm" data-go="'+i+'">Xem 3D ▸</button></td></tr>';}).join('');
    g.innerHTML='<div class="card gt"><div class="gt-g"><div class="gt-l"><div class="gt-k">HT-HydroTwin · Bản sao số song sinh</div><h1>Hồ chứa nước Hòa Trung</h1><h3>Giới thiệu chung</h3><p>Hồ chứa nước Hòa Trung là một trong hai hồ chứa lớn của thành phố Đà Nẵng, chặn suối Hòa Trung tại thôn Tân Ninh, xã Hòa Liên, huyện Hòa Vang, cách trung tâm thành phố khoảng 20 km về phía Bắc. Hồ được xây dựng từ năm 1981 và đưa vào khai thác năm 1985. Sau trận lũ lịch sử năm 1999, khi mực nước lên gần đỉnh đập, công trình được sửa chữa năm 2002 (nâng cao đỉnh đập, làm tường chắn sóng, gia cố mặt đập và tràn xả lũ) và hoàn thiện nâng cấp năm 2017 trong dự án WB5.</p><div class="gt-2"><div class="gt-box"><h3>Nhiệm vụ</h3><ul><li>Điều tiết giảm lũ cho hạ du</li><li>Tưới cho 650 ha đất canh tác</li><li>Cấp nước thô 10.000 m³/ngày đêm</li></ul></div><div class="gt-box"><h3>Cụm công trình đầu mối</h3><ul><li>Đập đất</li><li>Tràn xả lũ</li><li>Cống và tháp van</li><li>Nhà quản lý</li></ul></div></div></div><figure class="gt-r">'+'<div class="seg gt-tab">'+(dd?'<button class="btn sm on" data-gt="uav">Ảnh UAV 2026</button>':'')+'<button class="btn sm'+(dd?'':' on')+'" data-gt="gg">Vị trí trên ảnh vệ tinh</button></div>'+'<div class="gt-p" data-p="gg"'+(dd?' hidden':'')+'><div id="gtMap" class="gt-map"></div>'+'<figcaption>Hồ Hòa Trung, xã Hòa Liên, huyện Hòa Vang, TP. Đà Nẵng · <a href="https://earth.google.com/web/@16.0781,108.0520,60a,4500d,35y,0h,45t,0r" target="_blank" rel="noopener">Mở trong Google Earth ↗</a></figcaption></div>'+(dd?'<div class="gt-p" data-p="uav"><img alt="Ảnh màu '+esc(dd.ten)+'" '+(C.gt_anh?'class="gt-cut" ':'')+'src="data:'+(C.gt_anh?(C.gt_anh_mime||'image/jpeg'):'image/jpeg')+';base64,'+(C.gt_anh||dd.rgb)+'"><figcaption>Ảnh trực giao UAV – '+esc(dd.ten)+(C.gt_anh?' (mặt nước tô theo vùng lòng hồ lúc bay, +'+String(dd.wl_bay).replace('.',',')+' m)':'')+'</figcaption></div>':'')+'</figure></div></div>';
    /* ===== Thông số hồ & công trình đầu mối — sửa số liệu ở đây ===== */
    var GTI={
      tongquan:{tieu_de:'Vị trí công trình',rows:[
        ['Tên công trình','Hồ chứa nước Hòa Trung','Công trình thủy lợi trọng điểm TP. Đà Nẵng'],
        ['Vị trí địa lý','Xã Hòa Liên & Hòa Ninh, H. Hòa Vang, TP. Đà Nẵng','Cách trung tâm TP. Đà Nẵng ~20 km về phía Bắc'],
        ['Năm xây dựng','1981–1983',''],
        ['Cấp công trình','Cấp II','Đập, hồ chứa nước lớn (NĐ 114/2018/NĐ-CP)'],
        ['Diện tích lưu vực (F<sub>lv</sub>)','16,50 km²','Thuộc hệ thống lưu vực sông Cu Đê'],
        ['Nhiệm vụ tưới','650 ha đất canh tác','Phục vụ 2 xã Hòa Liên và Hòa Sơn (P = 85%)'],
        ['Nhiệm vụ cấp nước thô','10.000 m³/ngày đêm','Cấp cho NMN Hòa Trung & Khu Công nghệ cao'],
        ['Nhiệm vụ phòng lũ','Điều tiết giảm lũ hạ du','Bảo vệ dân cư & hạ tầng Khu Công nghệ cao']]},
      ho:{tieu_de:'Thông số hồ chứa',
        muc:[ /* [tên, ký hiệu, cao trình m, ghi chú] */
          ['Mực nước dâng bình thường','MNDBT',41.10,'Tương ứng cao trình ngưỡng tràn xả lũ'],
          ['Mực nước chết','MNC',26.50,'Giới hạn khai thác cạn cuối mùa khô'],
          ['Mực nước dâng gia cường','MNDGC',43.26,'Ứng với tần suất lũ thiết kế P = 1,0%']],
        dung_tich:[ /* [tên, ký hiệu, giá trị, đơn vị, ghi chú] */
          ['Dung tích toàn bộ','W<sub>tb</sub>','11,01','triệu m³','Dung tích hồ ứng với MNDBT (+41,10 m)'],
          ['Dung tích hữu ích','W<sub>hi</sub>','10,67','triệu m³','Phần dung tích điều tiết cấp nước'],
          ['Dung tích chết','W<sub>c</sub>','0,34','triệu m³','Thực đo kiểm định hiện trạng còn 0,26 triệu m³']],
        dinh_dap:44.70,tuong:45.60,nguong_cong:24.50},
      dau_moi:{tieu_de:'Công trình đầu mối',cards:[
        {g:'dap',ten:'Đập chính',phu:'Đập đất đồng chất',mau:'#8d6e63',rows:[
          ['Chiều dài đỉnh đập','L<sub>đ</sub>','896,64 m','Tuyến đập đất đồng chất'],
          ['Chiều cao đập lớn nhất','H<sub>max</sub>','26,50 m','Tại mặt cắt lòng sông sâu nhất'],
          ['Chiều rộng mặt đập','B<sub>đ</sub>','4,10 m','Gia cố mặt bê tông M250 dày 0,20 m'],
          ['Cao trình đỉnh đập / tường chắn sóng','Z<sub>đ</sub>','+44,70 / +45,60 m','Đã nâng cao +0,60 m so với thiết kế cũ']]},
        {g:'tran',ten:'Tràn xả lũ',phu:'Tràn đỉnh rộng, chảy tự do',mau:'#607d8b',rows:[
          ['Cao trình ngưỡng tràn','Z<sub>tr</sub>','+41,10 m','Kết cấu bê tông cốt thép'],
          ['Chiều rộng tràn','B<sub>tr</sub>','40,0 m','Tiêu năng bằng dốc nước (94 m) & mũi phun'],
          ['Lưu lượng xả lũ thiết kế (P = 1,0%)','Q<sub>tk</sub>','216,50 m³/s','Cột nước trên tràn H<sub>tr</sub> = 2,16 m'],
          ['Lưu lượng xả lũ kiểm tra (P = 0,2%)','Q<sub>kt</sub>','273,10 m³/s','Cột nước trên tràn H<sub>kt</sub> = 2,52 m']]},
        {g:'cong',ten:'Cống lấy nước',phu:'Cống thép bọc BT tự lèn M400',mau:'#455a64',rows:[
          ['Đường kính & chiều dài cống','D / L<sub>c</sub>','D = 1,00 m / L = 125 m','Tháp van đặt tại thượng lưu, độ dốc i = 0,5%'],
          ['Cao trình ngưỡng cống','Z<sub>c</sub>','+24,50 m','Cửa van phẳng, vận hành điện kết hợp cơ'],
          ['Lưu lượng lấy nước thiết kế (P = 85%)','Q<sub>tk</sub>','1,20 m³/s','Cấp nước tưới & nước thô sinh hoạt']]}]}
    };
    var f2=function(x){return (x>=0?'+':'')+x.toFixed(2).replace('.',',');};
    var secTQ='<section class="card gt gt-sec"><h2>'+GTI.tongquan.tieu_de+'</h2><div class="gt-ov">'+GTI.tongquan.rows.map(function(r){return '<div class="gt-ovi"><span>'+r[0]+'</span><b>'+r[1]+'</b><i>'+r[2]+'</i></div>';}).join('')+'</div></section>';
    /* thước mực nước */
    var H=GTI.ho,z0=22,z1=47,PX=function(z){return 12+(z1-z)/(z1-z0)*296;};
    var MN={};H.muc.forEach(function(m){MN[m[1]]=m[2];});
    var band=function(a,b,c,t){return '<rect x="40" y="'+PX(b)+'" width="120" height="'+(PX(a)-PX(b))+'" fill="'+c+'"/>'+(t&&PX(a)-PX(b)>16?'<text x="100" y="'+((PX(a)+PX(b))/2+4)+'" text-anchor="middle" font-size="11" fill="#fff" font-weight="600">'+t+'</text>':'');};
    var LY={},ly=[[H.tuong,'t'],[H.dinh_dap,'d'],[0,'g'],[0,'b'],[0,'c'],[H.nguong_cong,'n']];var lv=function(z,lab,c,dash,yy){return '<line x1="34" x2="166" y1="'+PX(z)+'" y2="'+PX(z)+'" stroke="'+c+'" stroke-width="1.6"'+(dash?' stroke-dasharray="5 3"':'')+'/>'+(Math.abs(yy-PX(z))>1?'<line x1="166" x2="172" y1="'+PX(z)+'" y2="'+yy+'" stroke="'+c+'"/>':'')+'<text x="174" y="'+(yy+4)+'" font-size="11.5" fill="currentColor"><tspan font-weight="700">'+lab+'</tspan> '+f2(z)+'</text>';};var spread=function(zs){var ys=zs.map(PX),o=ys.slice();for(var i=1;i<o.length;i++)if(o[i]-o[i-1]<14)o[i]=o[i-1]+14;return o;};
    var gauge='<svg viewBox="0 0 340 330" class="gt-gauge" role="img" aria-label="Các mốc mực nước hồ">'+
      '<rect x="40" y="'+PX(z1)+'" width="120" height="'+(PX(z0)-PX(z1))+'" fill="color-mix(in srgb,var(--line) 40%,transparent)"/>'+
      band(z0,MN.MNC,'#355c7d','Dung tích chết')+band(MN.MNC,MN.MNDBT,'#2a7fb8','Dung tích hữu ích')+band(MN.MNDBT,MN.MNDGC,'#7fb8de','Gia cường')+
      '<polygon points="160,'+PX(H.tuong)+' 166,'+PX(H.tuong)+' 166,'+PX(H.dinh_dap)+' 186,'+PX(z0)+' 160,'+PX(z0)+'" fill="#a1887f" opacity=".9"/>'+
      (function(){var L=[[H.tuong,'Tường chắn sóng','#5d4037',0],[H.dinh_dap,'Đỉnh đập','#8d6e63',0],[MN.MNDGC,'MNDGC','#5aa0d0',1],[MN.MNDBT,'MNDBT','#1f6fae',0],[MN.MNC,'MNC','#1d3d5c',0],[H.nguong_cong,'Ngưỡng cống','#455a64',1]];var Y=spread(L.map(function(l){return l[0];}));return L.map(function(l,i){return lv(l[0],l[1],l[2],l[3],Y[i]);}).join('');})()+
      [25,30,35,40,45].map(function(z){return '<text x="30" y="'+(PX(z)+4)+'" font-size="10" text-anchor="end" fill="var(--mute)">'+z+'</text><line x1="34" x2="40" y1="'+PX(z)+'" y2="'+PX(z)+'" stroke="var(--mute)"/>';}).join('')+'</svg>';
    var secHo='<section class="card gt gt-sec"><h2>'+H.tieu_de+'</h2><div class="gt-ho"><div>'+gauge+'</div><div>'+
      '<h3>Mực nước</h3><div class="gt-kp">'+H.muc.map(function(m){return '<div class="gt-kpi"><span>'+m[0]+' <em>'+m[1]+'</em></span><b>'+f2(m[2])+' <small>m</small></b><i>'+m[3]+'</i></div>';}).join('')+'</div>'+
      '<h3>Dung tích</h3><div class="gt-kp">'+H.dung_tich.map(function(m){return '<div class="gt-kpi"><span>'+m[0]+' <em>'+m[1]+'</em></span><b>'+m[2]+' <small>'+m[3]+'</small></b><i>'+m[4]+'</i></div>';}).join('')+'</div></div></div></section>';
    var secDM='<section class="card gt gt-sec"><h2>'+GTI.dau_moi.tieu_de+'</h2><div class="gt-dm">'+GTI.dau_moi.cards.map(function(c){return '<div class="gt-dmc" style="--c:'+c.mau+'"><div class="gt-dmh"><div><b>'+c.ten+'</b><span>'+c.phu+'</span></div><button class="btn sm" data-g3="'+c.g+'">Xem 3D ▸</button></div>'+
      c.rows.map(function(r){return '<div class="gt-dmr"><div class="gt-dml">'+r[0]+' <em>'+r[1]+'</em><i>'+r[3]+'</i></div><b>'+r[2]+'</b></div>';}).join('')+'</div>';}).join('')+'</div></section>';
    g.insertAdjacentHTML('beforeend',secTQ+secHo+secDM);
    g.querySelectorAll('[data-g3]').forEach(function(b){b.onclick=function(){show('ct3d');var k=b.dataset.g3,n=0,tr=function(){var x=document.querySelector('#bSolo button[data-g="'+k+'"]');if(x&&!$('bBody').hidden)x.click();else if(n++<60)setTimeout(tr,250);};setTimeout(tr,300);};});
    g.querySelectorAll('[data-gt]').forEach(function(b){b.onclick=function(){g.querySelectorAll('[data-gt]').forEach(function(x){x.classList.toggle('on',x===b);});g.querySelectorAll('.gt-p').forEach(function(p){p.hidden=p.dataset.p!==b.dataset.gt;});if(window._gtMap)setTimeout(function(){window._gtMap.invalidateSize();},50);};});
    (function(){var el=document.getElementById('gtMap');if(!el||typeof L==='undefined')return;var m=L.map(el,{scrollWheelZoom:true,zoomControl:true,attributionControl:true}).setView([16.0781,108.0520],14);L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,attribution:'Ảnh vệ tinh © Esri'}).addTo(m);L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',{maxZoom:19}).addTo(m);L.circleMarker([16.0812,108.0592],{radius:7,color:'#fff',weight:2,fillColor:'#d32f2f',fillOpacity:1}).addTo(m).bindTooltip('Đập Hòa Trung',{direction:'right',offset:[8,0]});L.circleMarker([16.0781,108.0480],{radius:0,opacity:0}).addTo(m).bindTooltip('Hồ Hòa Trung',{permanent:true,direction:'center',className:'gt-lbl'});window._gtMap=m;setTimeout(function(){m.invalidateSize();},200);})();
    
    g.querySelectorAll('[data-v2]').forEach(function(b){b.onclick=function(){show(b.dataset.v2);};});
    g.querySelectorAll('[data-go]').forEach(function(b){b.onclick=function(){window._goTer=+b.dataset.go;show('antoan');};});
  })();
  var h=(location.hash||'').slice(1);if(h==='congtrinh')h='antoan';show(['antoan','webgis','ct3d','dulieu','hadu','mucnuoc','mophonglu','gioithieu'].indexOf(h)>=0?h:'gioithieu');
}

var CORE=JSON.parse(document.getElementById('core').textContent);
if(hasData(CORE))start(CORE,{});else blank(CORE);
})();
