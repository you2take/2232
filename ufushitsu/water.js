"use strict";
// 波面ごとの勾配を合成してから、ひとつの法線で景色を屈折させる。
function waterSurface(canvas) {
  const gl = canvas.getContext("webgl2", {
    antialias: false,
    alpha: false,
    depth: false,
  });
  if (!gl) return null;
  const program = gl.createProgram();
  function shader(type, code) {
    const s = gl.createShader(type);
    gl.shaderSource(s, code);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
  }
  shader(
    gl.VERTEX_SHADER,
    `#version 300 es
  out vec2 uv;
  void main() {
    vec2 p = vec2((gl_VertexID<<1)&2,gl_VertexID&2);
    uv=vec2(p.x,1.-p.y);
    gl_Position=vec4(p*2.-1.,0.,1.);
  }`,
  );
  shader(
    gl.FRAGMENT_SHADER,
    `#version 300 es
  precision highp float;
  in vec2 uv;
  out vec4 color;
  uniform sampler2D a,b,film,detail,vapor;
  uniform int material;
  uniform float time,blend,aspect,ratio,oldRatio,energy;
  uniform vec3 lens,orb;
  uniform vec2 pull;
  uniform float approach;
  uniform vec2 cursor;
  uniform int count;
  uniform vec4 drops[14],pendant,rings[16];
  uniform int ringCount;
  vec2 crop(vec2 p, vec2 span){return p*span+vec2(.5,material==1?.82:aspect>.8?.19:.5)*(1.-span);}
  // 原画の空に風を通す。山際、葉脈、球の縁、電線は止めておく。
  vec2 sky(vec2 v){
    if(energy==0.)return v;
    float margin=min(v.x,1.-v.x);
    float mask=0.;
    if(material==2){
      float wire=min(.28+.42*margin,.627-.56*v.x);
      float line=min(wire,.236+.43*margin);
      mask=1.-smoothstep(line-.085,line,v.y);
      mask*=smoothstep(.11,.19,length((v-vec2(.504,.384))*vec2(ratio,1.)));
    }else{
      vec2 q=(v-orb.xy)*vec2(ratio,1.)/orb.z;
      float d=length(q);
      if(material==0){
        float summit=ratio<1.?.54:.13+.37*margin;
        mask=(1.-smoothstep(summit-.077,summit,v.y))*smoothstep(1.07,1.37,d);
      }else{
        float left=.406-.74*v.y+.43*v.y*v.y;
        float right=1.-.18*v.y-.35*v.y*v.y;
        mask=smoothstep(.035,.14,max(left-v.x,v.x-right))*(1.-smoothstep(.6,.77,v.y));
      }
    }
    float flow=time*.29+v.y*6.+.55*sin(v.x*8.-time*.13);
    vec2 wind=vec2(.026*sin(flow)+.009*sin(2.17*flow),.004*sin(flow*1.31+v.x*6.));
    return v+energy*wind*mask*smoothstep(.0,.066,margin);
  }
  // 層ごとに少しずつ速さをずらして風下へ運ぶ。
  float cloud(vec2 p,float seconds){
    p.x-=seconds*.18;
    float n=textureLod(vapor,p/128.,0.).r*.51;
    p=p*2.07+vec2(seconds*.074,n*1.43);
    n+=textureLod(vapor,p/128.,0.).r*.29;
    n+=textureLod(vapor,(p*2.2+vec2(0.,n))/128.,0.).r*.14;
    n+=textureLod(vapor,p*4.6/128.,0.).r*.06;
    return smoothstep(.26,.76,n);
  }
  float cloud(vec2 p){return cloud(p,time);}
  vec3 cityAt(vec2 v,float blur) {
    vec3 c=textureLod(b,sky(v),blur).rgb;
    float band=abs(v.y-.36+.066*(v.x-.5));
    if(band<.066 && abs(v.x-.5)<.19){
      float veil=cloud(v*vec2(24.,83.))*(1.-smoothstep(.0,.066,band));
      c=mix(c,vec3(.16,.092,.148),veil*.38*energy*(1.-smoothstep(.08,.19,abs(v.x-.5))));
    }
    if(v.y<.276)return c;
    vec2 lamps=textureLod(detail,vec2(v.x,(v.y*941.-260.)/680.),0.).rg;
    float warm=smoothstep(.015,.19,c.r-c.b*.93);
    float distanceHaze=1.-smoothstep(.54,.88,v.y);
    vec3 unlit=vec3(.044,.054,.076)+distanceHaze*vec3(.077,.11,.157)+c.g*.046;
    c=mix(c,unlit,warm*lamps.g*.975);
    return c+vec3(1.,.59,.23)*lamps.r*(.46+warm*.87);
  }
  mat2 rotate2(float angle){
    float c=cos(angle),s=sin(angle);
    return mat2(c,s,-s,c);
  }
  // 紅葉の朱を周囲の薄雲から分離。茎からの距離に応じて葉のしなりを遅らせる。
  vec3 maple(vec3 base,vec2 v){
    vec2 dim=vec2(1672.,941.);
    vec2 pivot=vec2(835.,408.);
    vec2 p=v*dim-pivot;
    if(abs(p.x)>91. || p.y< -4. || p.y>120. || energy==0.)return base;
    float phase=time*1.05-.006*length(p);
    float swing=.265*sin(phase)+.093*sin(phase*1.7+.4)+pull.x*.14;
    vec2 local=rotate2(-swing)*p;
    float pitch=.39*sin(time*.86+.8);
    local.x=9.+(local.x-9.)/cos(pitch);
    local.y+=.056*local.x*sin(phase*1.64)+.025*local.y*sin(time*1.43);
    vec3 pigment=textureLod(b,(pivot+local)/dim,0.).rgb;
    float ink=smoothstep(.107,.295,pigment.r-pigment.g);
    ink*=1.-smoothstep(.93,1.04,length((local-vec2(10.,54.))/vec2(58.,53.)));
    // 細い葉柄は一本の曲線として復元。
    float stem=1.-smoothstep(.32,1.15,abs(local.x-local.y*.225));
    stem*=smoothstep(-1.,1.,local.y)*(1.-smoothstep(42.,45.,local.y));
    float cut=1.-smoothstep(.76,1.16,length((p-vec2(10.,52.))/vec2(67.,60.)));
    float stemCut=(1.-smoothstep(1.4,3.4,abs(p.x-p.y*.225)))*(1.-smoothstep(18.,29.,p.y));
    vec3 skyTone=mix(vec3(.313,.297,.278),vec3(.795,.713,.636),smoothstep(24.,119.,p.y+.31*p.x));
    skyTone+=.134*(cloud(p*vec2(.045,.065))-.5);
    skyTone+=.042*(textureLod(vapor,p/128.,0.).r-.5);
    if(stemCut>.0){
      vec2 beside=vec2((pivot.x+p.y*.225-4.)/dim.x,v.y);
      base=mix(base,textureLod(b,beside,1.).rgb,stemCut*smoothstep(-4.,0.,p.y));
    }
    base=mix(base,skyTone,cut*smoothstep(1.,22.,p.y));
    base=mix(base,vec3(.257,.109,.066),stem*.92);
    return mix(base,pigment*(1.+.08*sin(phase+local.x*.04)),ink);
  }
  // 映り込む太陽と、球面・湖の反射が共通の軌道をたどる。
  vec2 sunTravel(){
    return energy*vec2(.165*sin(time*.193),.057*sin(time*.157));
  }
  // 山肌は動かさず、谷ごとの霧の濃さと高度を変える。奥の層は風速を抑える。
  vec3 mountainMist(vec3 c,vec2 v,vec2 q){
    float radius=length(q);
    float tone=dot(c,vec3(.27,.63,.10));
    vec3 pearl=vec3(.978,.928,.866);
    if(radius<.85 && q.y>-.22 && q.y<.18){
      // 水球の中の山並みは上下反転して見える。
      float layer=(1.-smoothstep(.0,.17,abs(q.y+.042+.05*sin(q.x*5.))))*
                  (1.-smoothstep(.56,.85,radius))*smoothstep(.18,.43,tone);
      float wisps=cloud(vec2(q.x*4.6+time*.107,q.y*14.1));
      return mix(c,pearl,.36*wisps*layer);
    }
    bool tall=ratio<1.;
    float lake=tall?.759:.745;
    float y=(v.y-lake)/(tall?.20:.60)+1.;
    if(y<.025 || y>1. || radius<1.)return c;
    float x=v.x;
    float valley=tall?1.-abs(x-.50)*1.88:1.-abs(x-.49)*2.06;
    float upper=tall?.31+.42*valley:.24+.71*valley+.14*smoothstep(.55,.93,x);
    float shelf=.914-.102*cos(x*5.7)+.029*sin(17.*x);
    if(!tall)shelf-=.114;
    float far=cloud(vec2(x*9.+.116*time,y*13.+.76*sin(x*13.+.24*time)));
    float near=cloud(vec2(x*7.-.013*time+8.,y*15.+far*1.41-.12*time));
    float bank=1.-smoothstep(.013,.217,abs(y-upper+.115*(far-.5)));
    float strip=1.-smoothstep(.0,.159,abs(y-shelf+.079*(near-.5)));
    float fog=bank*(.76*far+.24*near)+strip*(.27*far+.73*near);
    float visibility=smoothstep(.09,.36,tone)*(1.-smoothstep(.74,.944,tone));
    float mask=visibility*smoothstep(1.,1.047,radius)*(1.-smoothstep(.939,1.,y));
    float density=clamp(fog-.25*(bank+strip),-.22,.81)*mask;
    return c+(pearl-c)*density*.86;
  }
  vec3 sunlight(vec3 c,vec2 v,vec2 q){
    if(energy==0.)return c;
    c=mountainMist(c,v,q);
    vec2 travel=sunTravel();
    float d=length(q);
    if(d<.89 && q.y>.03){
      vec2 origin=ratio<1.?vec2(.281,.337):vec2(.286,.336);
      vec2 s=q-origin-travel;
      float r=length(s);
      // 反対側にある同じ雲海を使って、太陽が通り過ぎた背景を補う。
      float old=1.-smoothstep(.165,.32,length(q-origin));
      vec2 opposite=orb.xy+vec2(-q.x-.065,q.y)*orb.z/vec2(ratio,1.);
      c=mix(c,textureLod(b,opposite,1.).rgb,old);
      float mist=cloud(q*vec2(4.2,12.),time*.28);
      float veil=smoothstep(-.078,.16,q.y-origin.y+.34*(q.x-origin.x)+.105*(mist-.44));
      float halo=exp(-r*r*19.);
      c+=halo*vec3(.28,-.062,-.084);
      vec3 disc=mix(vec3(.934,.137,.084),vec3(.70,.075,.062),smoothstep(-.09,.16,s.y));
      float edge=1.-smoothstep(.149,.158,r);
      c=mix(c,disc,edge*(.98-.86*veil));
      // 球の空を横切る二層の雲。下縁に太陽からの光が透ける。
      float air=smoothstep(.056,.235,q.y)*(1.-smoothstep(.59,.84,d));
      vec2 flow=vec2(q.x,q.y+.092*q.x+.038*mist);
      float farCloud=cloud(flow*vec2(3.7,9.1),time*.21);
      float nearCloud=cloud(flow*vec2(5.3,17.4)+vec2(3.1,farCloud),time*.48);
      float cloudMass=smoothstep(.27,.89,.56*farCloud+.44*nearCloud);
      float light=exp(-abs(flow.y-.41)*9.)*(.27+.73*halo);
      vec3 silver=mix(vec3(.94,.875,.82),vec3(1.,.655,.457),halo*.7);
      c=mix(c,silver,air*cloudMass*(.32+light*.34));
      c+=vec3(1.,.86,.73)*air*light*.091*nearCloud;
    }
    if(d>.81 && d<1.19){
      float slide=travel.x*.78;
      float a=.669+slide;
      vec2 star=q-vec2(sin(a),-cos(a))*.991;
      // 球面上の光源を回転させ、元の反射と二重にならないようにする。
      float cap=smoothstep(.81,.96,d)*(1.-smoothstep(1.06,1.19,d));
      float shine=1.-smoothstep(.24,.56,length(star));
      float side=1.-smoothstep(.14,.37,length(q+vec2(.986,-.022)));
      if(shine+side>0.){
        vec2 reflected=rotate2(-slide*cap*(shine-.36*side))*q;
        vec3 highlight=textureLod(b,orb.xy+reflected*orb.z/vec2(ratio,1.),.1).rgb;
        c=mix(c,highlight,cap*max(shine,side));
      }
      float glow=exp(-length(star)*21.);
      float streak=exp(-abs(star.x)*119.-abs(star.y)*14.)+exp(-abs(star.y)*171.-abs(star.x)*12.);
      float arc=exp(-abs(d-.97)*62.-abs(q.x+travel.x*.85)*7.)*smoothstep(.55,.89,q.y);
      c+=vec3(1.,.84,.61)*(.24*glow+.23*streak+.48*arc);
    }
    float line=ratio<1.?.757:.744;
    if(v.y>line){
      float deep=(v.y-line)/(1.-line);
      float x=q.x-(ratio<1.?.019:.027);
      float wave=textureLod(vapor,vec2(time*.012,v.y*2.09-time*.025),0.).r-.5;
      float dx=travel.x*(.08+.89*deep)+wave*(.017+.058*deep);
      float shift=dx*smoothstep(.0,.061,deep);
      vec3 band=textureLod(b,v-vec2(shift*orb.z/ratio,0.),.7).rgb;
      float old=smoothstep(.131,.285,c.r-c.g);
      float red=smoothstep(.108,.31,band.r-band.g);
      c=mix(c,vec3(dot(c,vec3(.25,.52,.23)))*vec3(1.05,1.,.94),old);
      c=mix(c,band,red);
      float shaft=exp(-abs(x-shift)*13.)*(.09+.15*(wave+.5));
      c+=vec3(1.,.44,.18)*shaft*(.38+c.r);
    }
    return c;
  }
  // 楕円の断面と葉に濡れ広がる部分を滑らかにつなぐ。
  float profile(vec2 p){
    float radius=max(.001,pendant.x);
    vec2 local=(p-vec2(0.,pendant.z))/vec2(radius,pendant.y);
    float bulb=(length(local)-1.)*radius;
    float y=max(0.,p.y)/radius;
    float throat=.52*(1.-pow(pendant.w,4.));
    float neck=abs(p.x)-radius*(throat+.91*exp(-5.7*y));
    neck=max(neck,p.y-pendant.z);
    float join=radius*.36;
    float h=max(0.,join-abs(neck-bulb))/join;
    float shape=min(neck,bulb)-.25*h*h*join;
    if(pendant.w>=1.)shape=bulb;
    if(pendant.x<.1 || pendant.w>=1.){
      float remnant=length(p*vec2(.68,1.)+vec2(0.,1.5))-4.;
      shape=pendant.x<.1?remnant:min(remnant,shape);
    }
    return max(shape,-p.y-1.);
  }
  vec3 hangingDrop(vec3 base,vec2 p,float aa){
    bool roof=material==0;
    if(abs(p.x)>27. || p.y< -3. || p.y>(ratio<1.?261.:96.))return base;
    if(roof && pendant.x<.12)return base;
    float sdf=profile(p);
    if(sdf>aa)return base;
    // 循環する合成の段差をなくし、曲面の法線で光を折る。
    vec2 dx=vec2(.48,0.);
    vec2 slope=vec2(profile(p+dx)-profile(p-dx),profile(p+dx.yx)-profile(p-dx.yx));
    float facing=clamp(1.+sdf/max(3.,pendant.x),0.,1.);
    vec2 axis=slope/max(.001,length(slope));
    vec3 n=vec3(axis*facing,sqrt(max(0.,1.-facing*facing)));
    vec3 ray=refract(vec3(0.,0.,-1.),n,.751);
    vec2 sampleAt=roof?orb.xy+ray.xy*orb.z*1.28/vec2(ratio,1.):vec2(.458,.824)+ray.xy*vec2(.21,.37);
    vec3 refracted=textureLod(b,sampleAt,3.35).rgb;
    vec3 honey=vec3(1.,.848,.66);
    float rim=pow(1.-n.z,1.18);
    float upper=pow(max(0.,dot(n,normalize(vec3(-.34,-.68,.59)))),44.);
    float foot=exp(-pow(abs(n.y-.68)*5.,2.))*(1.-.77*abs(n.x));
    float band=smoothstep(.02,.73,n.y);
    vec3 glass=mix(base*.65,refracted,.46)+honey*(.029+.23*band);
    if(roof){
      float ruby=exp(-abs(n.x+.2)*5.-abs(n.y-.35)*3.);
      glass+=vec3(.68,.076,.016)*ruby;
      glass+=honey*pow(max(0.,dot(n,normalize(vec3(.48,-.51,.64)))),29.);
    }
    glass+=honey*(rim*(.72-.26*n.x)+.77*upper+.33*foot);
    vec2 lensPoint=(p-vec2(0.,pendant.z))/vec2(max(1.,pendant.x),pendant.y);
    float spark=length((lensPoint-vec2(-.49,-.48))*vec2(5.,8.));
    float crescent=exp(-abs(length(lensPoint)-.83)*15.)*smoothstep(.37,.84,lensPoint.y);
    glass+=honey*(.74*exp(-spark*spark)+.42*crescent+.38*exp(-abs(p.y-.4)*.83));
    float mask=(1.-smoothstep(-aa,aa,sdf))*smoothstep(.4,.91,blend);
    return mix(base,glass,mask);
  }
  vec3 landscape(vec2 v){
    if(material==2)return cityAt(v,0.);
    vec3 c=texture(b,sky(v)).rgb;
    if(material==0){
      // 消える前の滴に見える原画の細い朱の線を、左右の景色でつなぐ。
      vec2 size=vec2(textureSize(b,0));
      vec2 delta=v*size-(ratio<1.?vec2(432.,1186.):vec2(827.,660.));
      if(abs(delta.x)<9. && delta.y>=0. && delta.y<(ratio<1.?209.:40.)){
        vec2 stepX=vec2(10./size.x,0.);
        vec3 clearSky=.5*(textureLod(b,v-stepX,0.).rgb+textureLod(b,v+stepX,0.).rgb);
        c=mix(c,clearSky,1.-smoothstep(3.,9.,abs(delta.x)));
      }
    }
    vec2 q=(v-orb.xy)*vec2(ratio,1.)/orb.z;
    if(material==0)c=sunlight(c,v,q);
    if(dot(q,q)<.94){
      if(material==1){
        c=maple(c,v);
        // 森の輪郭を変えず、背後の薄雲だけを流す。
        float gap=q.y+.42*q.x;
        float mist=smoothstep(-.12,.14,gap)*(1.-smoothstep(.24,.5,gap));
        float fog=cloud(vec2(q.x*2.6,gap*5.),time*.27);
        c+=energy*mist*(fog-.5)*.24*smoothstep(.11,.38,c.g)*(1.-smoothstep(.54,.88,length(q)));
        float ink=textureLod(detail,q*.5+.5,0.).r;
        c=mix(c,vec3(.021,.024,.028),ink);
      }
    }
    return c;
  }
  vec3 scene(vec2 p) {
    vec2 span=min(vec2(1.),vec2(aspect/ratio,ratio/aspect));
    vec2 v=crop(p,span);
    if(blend>=1.) return landscape(v);
    float d=length((p-.5)*vec2(aspect,1.));
    float edge=blend*(length(vec2(aspect,1.))*.5+.48)-d;
    float k=smoothstep(.0,.48,edge);
    vec2 dir=normalize(p-.5+.00001);
    vec2 bend=dir*(k-k*k)*.085;
    vec2 oldSpan=min(vec2(1.),vec2(aspect/oldRatio,oldRatio/aspect));
    return mix(texture(a,crop(p,oldSpan)+bend).rgb,landscape(v-bend),k);
  }
  // 遠景ほど浅く見える水面上で、先行する波と、間隔の狭い後続波を重ねる。
  vec3 waveTrain(vec2 delta,float age,float life,float reach,float strength,float tilt,float grain){
    float t=clamp(age/life,0.,1.);
    delta.y/=tilt;
    float d=length(delta);
    float front=reach*(1.29*t-.29*t*t);
    float spacing=reach*(.084+.054*t);
    float z=(d-front)/spacing;
    if(z>1. || z< -4.1 || t>=1.)return vec3(0.);
    z+=.085*grain;
    float envelope=exp(-z*z*(z>0.?4.3:.305));
    float fade=(1.-smoothstep(.26,1.,t))/(1.+1.62*t);
    float amp=strength*envelope*fade*smoothstep(.0,.13,age)*smoothstep(.0,.62*spacing,d);
    float phase=6.28318*z-.43*z*z;
    vec2 normal=delta/max(d,.00001);
    return vec3(normal*sin(phase),cos(phase))*amp;
  }
  vec3 lake(vec3 sceneColor,vec2 v,vec2 span){
    bool leaf=material==1;
    bool tall=ratio<1.;
    float horizon=leaf?805./941.:tall?1395./1824.:700./941.;
    if(v.y<horizon || energy==0.)return sceneColor;
    float depth=(v.y-horizon)/(1.-horizon);
    float edge=smoothstep(0.,.054,depth);
    vec2 center=leaf?vec2(766.,844.)/vec2(1672.,941.):tall?vec2(.50,.792):vec2(.494,.801);
    vec2 radial=(v-center)*vec2(ratio,1.);
    float chop=textureLod(vapor,v*vec2(.95,2.4)+vec2(-time*.012,time*.015),0.).r-.5;
    vec3 wave=vec3(0.);
    for(int i=0;i<16;i++){
      if(i>=ringCount)break;
      vec4 hit=rings[i];
      vec2 delta=(uv-hit.xy)*span*vec2(ratio,1.)*.987;
      float y=v.y-delta.y;
      float tilt=.071+.116*clamp((y-horizon)/(1.-horizon),0.,1.);
      bool major=hit.w>0.;
      float reach=major?(leaf?.369:tall?.218:.404):(.068+.12*tilt)*(-hit.w);
      float life=major?5.8:1.85-.82*hit.w;
      if(abs(delta.x)>reach*1.15 || abs(delta.y)>reach*tilt*1.2)continue;
      wave+=waveTrain(delta,hit.z,life,reach,major?hit.w:-hit.w*.43,tilt,chop);
    }
    // 波の傾きで映り込みをずらし、波頭が向いた側だけを光らせる。
    wave=clamp(wave,vec3(-1.4),vec3(1.4))*edge;
    vec2 bent=clamp(v+vec2(.0023*wave.x/ratio,.009*wave.y)*(tall?.58:1.),vec2(0.,horizon),vec2(1.));
    vec3 water=textureLod(b,bent,.55).rgb;
    // 画面手前の静かな水を同じ反射軸に沿って映し、原画の固定された輪を消す。
    float extent=leaf?.58:tall?.271:.738;
    float stillRing=length(radial/vec2(1.,leaf?.105:tall?.163:.134))/extent;
    float waterMask=(1.-smoothstep(.75,1.08,stillRing))*smoothstep(.012,tall?.07:.152,depth);
    float textureY=(leaf?.958:tall?.869:.907)+(bent.y-center.y)*.66;
    float broken=textureLod(vapor,vec2(bent.x*1.8,bent.y*6.2-time*.035),0.).r-.5;
    vec2 rippleUV=vec2(bent.x+.011*broken/ratio,textureY+.0019*chop);
    vec3 calm=textureLod(b,rippleUV,.72).rgb;
    calm=mix(calm,textureLod(b,bent,4.65).rgb,.34);
    water=mix(water,calm,waterMask);
    if(!leaf){
      vec2 reflected=mix(bent,rippleUV,waterMask);
      vec2 q=(reflected-orb.xy)*vec2(ratio,1.)/orb.z;
      water=sunlight(water,reflected,q);
    }
    float light=wave.y*.74+wave.z*.45+wave.x*.153;
    float shade=max(0.,-light);
    vec3 warm=mix(vec3(.97,.815,.618),vec3(1.,.36,.12),clamp((water.r-water.g)*2.,0.,1.));
    water*=1.-.78*shade;
    water+=warm*max(.0,light)*(.72+.43*chop+.34*water.r);
    water+=warm*pow(max(.0,light),3.)*.47;
    return mix(sceneColor,water,edge*smoothstep(.67,1.,blend));
  }
  void main() {
    vec2 scale=vec2(aspect,1.);
    vec2 p=(uv-.5)*scale;
    vec2 slope=vec2(0.);
    float crest=0.;
    for(int i=0;i<14;i++){
      if(i>=count) break;
      vec4 hit=drops[i];
      vec2 delta=(uv-hit.xy)*scale;
      delta.y*=1.18+smoothstep(.56,.92,hit.y);
      float d=length(delta);
      float age=hit.z;
      float wave=d-.265*age;
      float width=.029+.035*age;
      float z=wave/width;
      if (abs(z)>2.7) continue;
      float amp=hit.w*exp(-z*z-1.9*age)*smoothstep(0.,.012,d);
      float phase=wave*215.-age*13.;
      slope+=delta/max(d,.0001)*amp*sin(phase);
      crest+=amp*cos(phase);
    }
    float depth=smoothstep(.61,1.,uv.y);
    float r=uv.y*125.+time*1.9;
    vec2 drift=vec2(.0012*sin(r+sin(p.x*13.)),.0018*sin(r*1.36+p.x*16.)+.0009*cos(r*3.7+time));
    if(material==1)depth*=smoothstep(.84,.882,uv.y);
    vec2 u=(uv-.5)*.987+.5+(drift*depth+cursor*.004)*energy;
    // 原画上の球の位置を画面に投影。指先に向かう張力と内部の屈折は別々に動かす。
    vec2 span=min(vec2(1.),vec2(aspect/ratio,ratio/aspect));
    vec2 q=(crop(u,span)-orb.xy)*vec2(ratio,1.)/orb.z;
    float dist=length(q);
    float influence=energy*smoothstep(.65,1.,blend);
    float body=1.-smoothstep(.86,1.24,dist);
    vec2 direction=pull/max(.001,length(pull));
    float drag=pow(max(0.,dot(q/max(.001,dist),direction)),4.);
    vec2 edge=-pull*(.065+.095*drag)*body;
    vec2 inside=pull*.32*(1.-smoothstep(.18,.97,dist));
    vec2 breath=q*sin(time*1.6)*.006;
    vec2 deflect=(edge+inside-breath*body)*influence;
    vec2 local=q+deflect;
    u+=deflect*orb.z/(vec2(ratio,1.)*span);
    vec2 offset=slope*.039/scale;
    vec3 rgb=material==2 && blend>=1.?vec3(0.):scene(u+offset);
    if(count>0){
      rgb.r=scene(u+offset*1.14).r;
      rgb.b=scene(u+offset*.87).b;
      rgb+=vec3(.92,.86,.74)*(.28*dot(slope,vec2(.58,-.82))+.12*crest);
    }
    if(material!=2)rgb=lake(rgb,crop(u+offset,span),span);
    if(length(local)<1. && approach>0.){
      vec3 normal=vec3(local,sqrt(max(0.,1.-dot(local,local))));
      vec3 light=normalize(vec3(pull*1.45+vec2(.25,-.5),.83));
      float specular=pow(max(0.,dot(normal,light)),155.);
      float fresnel=pow(1.-normal.z,2.);
      rgb+=vec3(1.,.92,.72)*influence*approach*(.66*specular+.4*fresnel);
    }
    // 膜厚から法線を復元し、ガラスの向こうの光を屈折させる。
    if(material!=2){
      vec2 dim=vec2(textureSize(b,0));
      vec2 anchor=material==1?vec2(766.,752.):ratio<1.?vec2(432.,1186.):vec2(827.,660.);
      vec2 v=crop(u,span);
      if(material==0){
        float loose=smoothstep(1.8,4.2,pendant.z/max(.1,pendant.x));
        v=mix(v,crop((uv-.5)*.987+.5,span),loose);
      }
      rgb=hangingDrop(rgb,v*dim-anchor,max(.6,.74*fwidth(v.x)*dim.x));
    }
    if(material==2 && blend>.0){
      vec2 pixel=1./vec2(textureSize(film,0));
      vec2 filmData=texture(film,uv).rg;
      float mass=filmData.r;
      float clear=clamp(filmData.g*4.2,.0,1.);
      vec2 across=texture(film,uv-vec2(pixel.x,0.)).rg-texture(film,uv+vec2(pixel.x,0.)).rg;
      float dx=across.r;
      float dy=texture(film,uv-vec2(0.,pixel.y)).r-texture(film,uv+vec2(0.,pixel.y)).r;
      vec2 gradient=vec2(dx,dy)*1.35;
      float coverage=smoothstep(.028,.3,mass+length(gradient)*.21);
      vec2 background=crop(u,span);
      float amount=smoothstep(.05,.94,blend);
      {
        // 細かな結露は動く滴とは別に置き、流れた跡だけ拭き取る。
        vec2 grid=uv*vec2(textureSize(film,0))/10.;
        vec2 cell=floor(grid);
        vec3 rnd=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
        rnd+=dot(rnd,rnd.yzx+33.33);
        rnd=fract((rnd.xxy+rnd.yzz)*rnd.zyx);
        vec2 bead=(fract(grid)-.14-.72*rnd.xy)*10.;
        float size=.25+.88*rnd.z*rnd.z;
        float speck=(1.-smoothstep(size*.3,size+.48,length(bead)))*(1.-clear);
        float blur=clamp(1.98-clear*1.28,0.,3.);
        vec3 city=cityAt(background+vec2(.008*across.g,0.),blur);
        vec3 sheen=mix(city,vec3(.38,.44,.51),.076*(1.-clear));
        sheen+=vec3(1.,.81,.62)*max(-across.g,0.)*(.23+.82*city.r);
        sheen+=speck*(.075-.19*bead.y-.075*bead.x)*(.52+.48*rnd.x);
        rgb=mix(rgb,sheen,amount);
      }
      if(coverage>.001){
        vec3 normal=normalize(vec3(gradient, .29+mass*.32));
        vec3 ray=refract(vec3(0.,0.,-1.),normal, .751);
        vec2 dist=ray.xy*vec2(1./ratio,1.)*.34;
        vec2 sampleAt=clamp(background+dist,0.,1.);
        vec3 light=cityAt(sampleAt,1.55);
        float specular=pow(max(0.,dot(normal,normalize(vec3(-.33,-.69,.66)))),36.);
        float sky=pow(max(0.,dot(normal,normalize(vec3(.41,.78,.47)))),10.);
        float rim=pow(1.-normal.z,2.);
        float edge=1.-smoothstep(.04,.19,mass);
        vec3 tint=vec3(.96,.89,.74);
        vec3 liquid=light*(.87+normal.y*.38)+tint*(specular*1.65+sky*.58+rim*.37);
        liquid+=vec3(.62,.72,.9)*max(0.,-normal.y)*.1;
        liquid*=1.-.35*edge;
        rgb=mix(rgb,liquid,coverage*amount*.82);
      }
    }
    // 長押しした位置に、上下が反転する小さな水晶体を作る。
    if(lens.z>.001){
      vec2 q=(uv-lens.xy)*scale/lens.z;
      float d=length(q);
      if(d<1.02){
        float z=sqrt(max(0.,1.-d*d));
        vec2 ray=q*vec2(1.,-1.)*lens.z*(.7+.47*(1.-z))/scale;
        vec2 v=clamp(lens.xy+ray,.0,1.);
        vec3 inside=scene(v);
        inside.r=scene(v+ray*.026).r;
        inside.b=scene(v-ray*.026).b;
        float glint=pow(max(0.,dot(vec3(q,z),normalize(vec3(.56,-.59,.58)))),85.);
        float rim=smoothstep(.79,1.,d);
        inside*=1.13-.62*rim;
        inside+=vec3(1.,.91,.75)*(glint+pow(rim,5.)*.77+.33*pow(1.-z,2.));
        rgb=mix(rgb,inside,1.-smoothstep(.99,1.01,d));
      }
    }
    color=vec4(rgb,1.);
  }`,
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const u = {};
  for (const key of [
    "rings",
    "ringCount",
    "pendant",
    "vapor",
    "detail",
    "film",
    "material",
    "a",
    "b",
    "time",
    "blend",
    "aspect",
    "ratio",
    "oldRatio",
    "lens",
    "orb",
    "pull",
    "approach",
    "cursor",
    "energy",
    "drops",
    "count",
  ])
    u[key] = gl.getUniformLocation(program, key);
  function makeLayer(unit, location) {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null,
    );
    gl.uniform1i(location, unit);
  }
  makeLayer(2, u.film);
  makeLayer(3, u.detail);
  const noise = new Uint8Array(128 * 128);
  for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 256;
  gl.activeTexture(gl.TEXTURE4);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.R8,
    128,
    128,
    0,
    gl.RED,
    gl.UNSIGNED_BYTE,
    noise,
  );
  gl.uniform1i(u.vapor, 4);
  const scenery = createScenery();
  gl.activeTexture(gl.TEXTURE0);
  const textures = new Map();
  let current, previous, start, entered, activeIndex;
  function change(image, now, index) {
    if (!textures.has(image)) {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        image,
      );
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        gl.LINEAR_MIPMAP_LINEAR,
      );
      textures.set(image, tex);
    }
    previous = current || image;
    current = image;
    activeIndex = index;
    entered = now;
    start = previous === current ? now - 1500 : now;
    gl.uniform1f(u.oldRatio, previous.naturalWidth / previous.naturalHeight);
    for (const [unit, img] of [previous, current].entries()) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, textures.get(img));
    }
    gl.uniform1i(u.a, 0);
    gl.uniform1i(u.b, 1);
    gl.uniform1f(u.ratio, image.naturalWidth / image.naturalHeight);
  }
  const samples = new Float32Array(56);
  function render(now, drops, cursor, still, lens, sphere, field, index) {
    // 原画のデコード中に前の景色の時刻で鳥を飛ばさない。
    if (!current || activeIndex !== index) return;
    gl.uniform1i(u.material, field ? index : 0);
    const lake = index === 2 || still ? null : rainfall?.lakeWaves(now);
    gl.uniform1i(u.ringCount, lake?.n || 0);
    if (lake?.n) gl.uniform4fv(u.rings, lake.waves);
    const map = scenery(index, Math.max(0, now - entered) / 1000, still);
    if (field) {
      if (map) {
        gl.activeTexture(gl.TEXTURE3);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          map,
        );
      }
      if (index !== 2) gl.uniform4fv(u.pendant, field);
      else {
        gl.activeTexture(gl.TEXTURE2);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          field,
        );
      }
      gl.activeTexture(gl.TEXTURE1);
    }
    const n = index === 2 ? 0 : Math.min(14, drops.length);
    for (let i = 0; i < n; i++) {
      const d = drops[drops.length - 1 - i];
      samples.set([d.x, d.y, (now - d.born) / 1000, d.strength], i * 4);
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(u.aspect, canvas.width / canvas.height);
    gl.uniform1f(u.time, now / 1000);
    gl.uniform1f(u.blend, still ? 1 : Math.min(1, (now - start) / 1300));
    gl.uniform1f(u.energy, still ? 0 : 1);
    gl.uniform3f(u.orb, ...sphere.bounds);
    gl.uniform2f(u.pull, sphere.x, sphere.y);
    gl.uniform1f(u.approach, sphere.a);
    gl.uniform3f(u.lens, lens.x, lens.y, still ? 0 : lens.r);
    gl.uniform2f(u.cursor, cursor.x, cursor.y);
    gl.uniform1i(u.count, still ? 0 : n);
    gl.uniform4fv(u.drops, samples);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { change, render };
}
