// GLSL shared by every pass. Colours are linear; distances are metres; directions are three.js world space (Y up).
// hash11 to hash32 are 'Hash without Sine' by David Hoskins (MIT, https://www.shadertoy.com/view/4djSRW).
export const COMMON=`
#define PI 3.14159265358979
float sat(float x){return clamp(x,0.,1.);}
vec3 sat(vec3 x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float hash11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float hash12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec3 hash32(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+1.),f.x),f.y);}
float fbm2(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vnoise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s/.9375;}
vec2 octEnc(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);vec2 e=n.y>=0.?n.xz:(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.);return e*.5+.5;}
vec3 octDec(vec2 f){f=f*2.-1.;vec3 n=vec3(f.x,1.-abs(f.x)-abs(f.y),f.y);float t=max(-n.y,0.);n.x+=n.x>=0.?-t:t;n.z+=n.z>=0.?-t:t;return normalize(n);}
void basis(vec3 n,out vec3 t,out vec3 b){float s=n.z>=0.?1.:-1.;float a=-1./(s+n.z);float c=n.x*n.y*a;t=vec3(1.+s*n.x*n.x*a,s*c,-s*n.x);b=vec3(c,s+n.y*n.y*a,-n.y);}
`
// Perspective depth helpers. uClip = near, far.
export const DEPTH=`
float linDepth(float d,vec2 c){return c.x*c.y/(c.y-d*(c.y-c.x));}
`
// Atmosphere in kilometres. Coefficients after Hillaire 2020; ozone gives the blue hour its colour.
export const ATMOS=`
const float RG=6360.,RT=6460.;
uniform vec4 uAir; // mie scale, rayleigh scale, mie g, ground albedo
uniform float uVeil; // optical thickness of the fine haze over a big city: it scatters blue more than red and makes a pale blue sky
void airMedium(float h,out vec3 rs,out float ms,out vec3 fs,out vec3 ext){
 float dr=exp(-max(h,0.)/8.)*uAir.y,dm=exp(-max(h,0.)/1.2)*uAir.x,oz=max(0.,1.-abs(h-25.)/15.);
 rs=vec3(6.6e-3,13.9e-3,32.4e-3)*dr;ms=3.996e-3*dm;fs=vec3(.8,1.,1.32)*uVeil*exp(-max(h,0.)/1.5)/1.5;
 ext=rs+4.44e-3*dm+fs/.95+vec3(2.3e-3,1.75e-3,.085e-3)*oz; // red as the eye's red receptors meet the ozone band, near 610 nm; with the usual value for 680 nm twilight turns plum
}
vec2 transUv(float r,float mu){
 float H=sqrt(RT*RT-RG*RG),rho=sqrt(max(0.,r*r-RG*RG)),d=max(0.,-r*mu+sqrt(max(0.,r*r*(mu*mu-1.)+RT*RT)));
 float a=RT-r,b=rho+H;return vec2((d-a)/(b-a),rho/H);
}
float raySphere(vec3 o,vec3 d,float R){float b=dot(o,d),c=dot(o,o)-R*R,q=b*b-c;if(q<0.)return -1.;q=sqrt(q);return -b-q>0.?-b-q:(-b+q>0.?-b+q:-1.);}
float phaseR(float c){return 3./(16.*PI)*(1.+c*c);}
float phaseM(float c,float g){float k=3./(8.*PI)*(1.-g*g)/(2.+g*g);return k*(1.+c*c)/pow(max(1e-4,1.+g*g-2.*g*c),1.5);}
`
// Mapping of the sky-view lookup table: azimuth around the compass, elevation packed around the horizon.
export const SKYMAP=`
vec2 skyUv(vec3 d){float l=asin(clamp(d.y,-1.,1.));return vec2(fract(atan(d.z,d.x)/(2.*PI)+1.),.5+.5*sign(l)*sqrt(abs(l)/(PI*.5)));}
`
export const HG=`float hg(float c,float g){return (1.-g*g)/(4.*PI*pow(max(1e-4,1.+g*g-2.*g*c),1.5));}`
