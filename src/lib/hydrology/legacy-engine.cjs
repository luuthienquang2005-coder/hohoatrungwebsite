/* NGUYÊN VĂN động cơ điều tiết hồ bóc từ HoaTrung-Twin_DiaHinh_update.html — KHÔNG SỬA.
 * Dùng làm mốc đối chiếu 1:1 cho hydrology.test.ts.
 * sha256(file gốc) = 1eb5c5adc2e9b420599d1e7401ac7bd60cd337bd0f2528a782b74edec51f7b87
 * sha256(khối script) = c78e1e286d07ed7d4c4c5da513004dd1cabc945531b85799b9f990d60ef56405 */
/* Digital Twin hồ chứa – động cơ điều tiết hồ: cân bằng nước, tràn tự do, cống đóng/mở.
   Quan hệ Z–F–V tra bảng, trên đỉnh bảng ngoại suy F không đổi. Đầu vào: chuỗi mưa (mưa – dòng chảy hồ tuyến tính)
   hoặc đường quá trình lũ đến (p.qin = {T:[giờ], Q:[m³/s]}, nhân hệ số p.kq). Tham số nạp từ lõi dữ liệu. */
var HTSIM=(function(){
  var g=9.81;
  function ip(x,X,Y){var n=X.length;if(x<=X[0])return Y[0];for(var i=1;i<n;i++)if(x<=X[i])return Y[i-1]+(Y[i]-Y[i-1])*(x-X[i-1])/(X[i]-X[i-1]);return null;}
  function area(Z,p){var t=p.zfv,n=t.Z.length;if(Z<=t.Z[0])return t.F[0]*1e6;var v=ip(Z,t.Z,t.F);return (v===null?t.F[n-1]:v)*1e6;}
  function vol(Z,p){var t=p.zfv,n=t.Z.length;if(Z<=t.Z[0])return 0;var v=ip(Z,t.Z,t.V);return v===null?(t.V[n-1]+t.F[n-1]*(Z-t.Z[n-1]))*1e6:v*1e6;}
  function zOf(W,p){var t=p.zfv,n=t.Z.length,w=W/1e6;if(w<=0)return t.Z[0];var z=ip(w,t.V,t.Z);return z===null?t.Z[n-1]+(w-t.V[n-1])/t.F[n-1]:z;}
  function qTran(Z,p){var h=Z-p.sill;return h>0?p.m*p.B*Math.sqrt(2*g)*Math.pow(h,1.5):0;}
  function design(P){var w=[],s=0,i;for(i=0;i<72;i++){var x=i<40?(i+0.5)/40:(72-i-0.5)/32;w.push(x*x);s+=x*x;}return w.map(function(v){return P*v/s;});}
  function qHyd(th,p){var T=p.qin.T,Q=p.qin.Q,n=T.length,dT=n>1?T[n-1]-T[n-2]:1;if(th<T[0]||th>T[n-1]+dT)return 0;
    var v=th<=T[n-1]?ip(th,T,Q):Q[n-1]*(1-(th-T[n-1])/dT);return v*(p.kq||1);}
  function run(rain,stepH,Zi,p){
    var n=Math.round(p.hours*3600/p.dt),dt=p.dt,W=vol(Zi,p),Qr=0,c=1-Math.exp(-dt/(p.K*3600));
    var out={t:[],Z:[],Qin:[],Qt:[],Qc:[],R:[]},Zmax=Zi,tmax=0,Qtmax=0,Qinmax=0,Vin=0,Vout=0;
    for(var k=0;k<n;k++){
      var th=k*dt/3600,Z=zOf(W,p),A=area(Z,p),qin,r=0;
      if(p.qin){qin=qHyd(th,p);}
      else{var idx=Math.floor(th/stepH+1e-9);r=(idx<rain.length?rain[idx]:0)/stepH;var Fc=Math.max(p.Flv*1e6-A,0);
        Qr+=(p.alpha*r/3.6e6*Fc-Qr)*c;qin=Qr+r/3.6e6*A;}
      var qt=qTran(Z,p),qc=(p.congOpen&&Z>p.zc)?p.Qc:0;
      W=Math.max(0,W+(qin-qt-qc)*dt);Vin+=qin*dt;Vout+=(qt+qc)*dt;
      Z=zOf(W,p);if(Z>Zmax){Zmax=Z;tmax=th+dt/3600;}if(qt>Qtmax)Qtmax=qt;if(qin>Qinmax)Qinmax=qin;
      if(k%3===0){out.t.push(th);out.Z.push(Z);out.Qin.push(qin);out.Qt.push(qt);out.Qc.push(qc);out.R.push(r);}
    }
    out.Zmax=Zmax;out.tmax=tmax;out.Qtmax=Qtmax;out.Qinmax=Qinmax;out.Vin=Vin;out.Vout=Vout;out.over=Zmax>p.zfv.Z[p.zfv.Z.length-1];return out;
  }
  /* cân bằng nước tháng: W đến, nhu cầu (triệu m³/tháng), bốc hơi tăng thêm (mm), thấm 1 %/tháng dung tích bình quân */
  function month(Zs,m0,p,b){
    var Vd=vol(p.MNC,p)/1e6,Vmax=vol(p.MNDBT,p)/1e6,V=vol(Zs,p)/1e6,rows=[],thieu=0;
    for(var i=0;i<12;i++){var m=(m0+i)%12,days=[31,28,31,30,31,30,31,31,30,31,30,31][m],F=area(zOf(V*1e6,p),p)/1e6;
      var need=b.NN[m]+(b.SH+b.CN)*days*86400/1e6,loss=b.BH[m]/1000*F+0.01*V,avail=V+b.W[m]-loss-Vd,cap=Math.max(0,Math.min(need,avail));
      var Vn=V+b.W[m]-loss-cap,spill=0;if(Vn>Vmax){spill=Vn-Vmax;Vn=Vmax;}if(Vn<Vd)Vn=Vd;
      var sh=need-cap;thieu+=sh;rows.push({m:m+1,W:b.W[m],need:need,loss:loss,cap:cap,thieu:sh,spill:spill,Z:zOf(Vn*1e6,p),V:Vn});V=Vn;}
    return {rows:rows,thieu:thieu};
  }
  function grid(p){var GP=[],GZ=[],i;for(i=0;i<=14;i++)GP.push(i*50);[-5,-4,-3,-2,-1,-0.5,0].forEach(function(d){GZ.push(+(p.MNDBT+d).toFixed(2));});return {GP:GP,GZ:GZ};}
  function library(p){var t0=Date.now(),G=grid(p),L=G.GZ.map(function(z){return G.GP.map(function(P){return run(design(P),1,z,p).Zmax;});});return {P:G.GP,Z:G.GZ,L:L,ms:Date.now()-t0};}
  function surrogate(lib,P,Z){var nP=lib.P.length,nZ=lib.Z.length,oo=(P<lib.P[0]||P>lib.P[nP-1]||Z<lib.Z[0]||Z>lib.Z[nZ-1]);
    var Pc=Math.min(Math.max(P,lib.P[0]),lib.P[nP-1]),Zc=Math.min(Math.max(Z,lib.Z[0]),lib.Z[nZ-1]),i=0,j=0;
    while(i<nP-2&&Pc>lib.P[i+1])i++;while(j<nZ-2&&Zc>lib.Z[j+1])j++;
    var a=(Pc-lib.P[i])/(lib.P[i+1]-lib.P[i]),b=(Zc-lib.Z[j])/(lib.Z[j+1]-lib.Z[j]);
    return {z:(1-a)*(1-b)*lib.L[j][i]+a*(1-b)*lib.L[j][i+1]+(1-a)*b*lib.L[j+1][i]+a*b*lib.L[j+1][i+1],ood:oo};}
  function rmse(lib,p,nTest){var s=0,seed=7,rnd=function(){seed=(seed*16807)%2147483647;return seed/2147483647;};
    for(var k=0;k<nTest;k++){var P=rnd()*700,Z=lib.Z[0]+rnd()*(lib.Z[lib.Z.length-1]-lib.Z[0]);var d=surrogate(lib,P,Z).z-run(design(P),1,Z,p).Zmax;s+=d*d;}return Math.sqrt(s/nTest);}
  return {ip:ip,area:area,vol:vol,zOf:zOf,qTran:qTran,design:design,run:run,month:month,library:library,surrogate:surrogate,rmse:rmse};
})();
if(typeof module!=='undefined')module.exports=HTSIM;

