import * as T from 'three'

const vertex=`
varying vec3 nView;
varying vec2 st;
varying vec3 place;
void main(){
  st=uv;
  nView=normalMatrix * normal;
  vec4 p=modelViewMatrix*vec4(position,1.);
  place=p.xyz;
  gl_Position=projectionMatrix*p;
}
`
const fragment=`
uniform sampler2D plate;
varying vec3 nView;
varying vec2 st;
varying vec3 place;
float gauss(float x){return exp(-x*x);}
float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(0.06711056,0.00583715))));}
void main(){
  float u=st.x,v=1.-st.y;
  vec3 color=texture2D(plate,st).rgb;
  float mark=grain(floor(st*vec2(1840.,2433.)))-.5;
  vec3 normal=normalize(nView);
  float ridges=1.-smoothstep(.029,.036,min(v,1.-v));
  float side=1.-smoothstep(.012,.026,min(u,1.-u));
  float zip=gauss((v-.102)*138.)+.36*gauss((v-.088)*234.);
  float rib=sin(u*370.);
  normal=normalize(normal+vec3(.165*ridges*rib+.025*side*cos(u*411.),.26*zip*sin(v*615.),0.));
  vec3 eye=normalize(vec3(-place.xy*.052,1.));
  float facing=clamp(dot(normal,eye),0.,1.);
  float grazing=pow(1.-facing,3.);
  vec3 r=reflect(-eye,normal);
  float diffuse=clamp(dot(normal,normalize(vec3(-.42,.71,.81))),0.,1.);
  float ambient=.76+.354*diffuse;
  float trough=gauss((v-.112)*245.)+.6*gauss((v-.934)*52.);
  float bounce=.032*(1.-v)+.055*max(-normal.y,0.);
  float mid=1.-smoothstep(.31,.6,abs(u-.5));
  float top=gauss((r.y-.78)*4.2)*gauss((r.x+.16)*1.42);
  float softbox=gauss((r.x+.48)*4.7)*gauss((r.y+.07)*1.12);
  float narrow=gauss((r.x-.79)*13.9)*gauss((r.y-.08)*1.54);
  float pole=.5*(1.+cos(st.x*1550.+.25*sin(st.y*610.)));
  float film=clamp((softbox*.19+narrow*.40+top*.124)*smoothstep(-.34,.23,r.z),0.,1.);
  film*=1.-.38*mid;
  film+=.058*pow(grazing,.5)+.024*side+.022*zip+.024*ridges*abs(rib);
  float sun=pow(max(0.,r.z),12.);
  float relaxed=gauss((r.y+.46)*12.)*gauss((r.x-.16)*2.2);
  float pigment=smoothstep(.34,.81,color.r)*smoothstep(.10,.44,color.g-color.b);
  vec3 base=color*(ambient-.16*trough+.04*mark+.026*ridges*rib-.023*side);
  base+=.0025*mark+vec3(1.,.86,.62)*bounce*.24;
  vec3 glow=vec3(1.,.99,.921)*(film+relaxed*.044)+vec3(.78,.88,1.)*narrow*.018;
  glow+=vec3(1.,.78,.4)*pigment*(.11*sun+.055*pole)*(.5+.5*mid);
  vec3 finalColor=mix(base,glow+base,.98-.45*base.r);
  gl_FragColor=vec4(clamp(finalColor,0.,1.),1.);
  #include <colorspace_fragment>
}
`

export function laminate(art:HTMLCanvasElement){
  const texture=new T.CanvasTexture(art)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=8
  texture.generateMipmaps=true
  const material=new T.ShaderMaterial({
    uniforms:{plate:{value:texture}},vertexShader:vertex,fragmentShader:fragment
  })
  return {
    texture,material,
    replace(c:HTMLCanvasElement){texture.image=c;texture.needsUpdate=true},
    dispose(){texture.dispose();material.dispose()}
  }
}
