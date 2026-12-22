"""Bake a new multi-scale cartographic relief from elevation and polygons.
Inputs are numeric data (Mapzen terrarium and Natural Earth geometries).
Projection, local slope, illumination, relief tint, rivers and settlement grain
are calculated here. No use of a pre-existing map or illustration.
"""
from terrain_source import CACHE,LEVELS
from pathlib import Path
import numpy as np, cv2 as cv, sys, json, math, time, gc

out=Path("public/flow")
out.mkdir(exist_ok=True,parents=True)

def geo(name):
    raw=json.loads((CACHE/("ne_10m_"+name+".geojson")).read_text(encoding="utf8"))
    for f in raw["features"]:
        g=f.get("geometry")
        if not g: continue
        kind=g['type']
        for group in (g['coordinates'] if kind.startswith('Multi') else [g['coordinates']]):
            points=group[0] if 'Polygon' in kind else group
            points=np.asarray(points,np.float64)[:,:2]
            if np.any((points[:,0]>64)&(points[:,0]<146)&(points[:,1]>-2)&(points[:,1]<59)):
                yield f['properties'],points

def tile(z):
    x0,y0,x1,y1=LEVELS[z]
    side=256*(2**z)
    W,H=(x1-x0+1)*256,(y1-y0+1)*256
    def flat(p):
        tx=(p[:,0]+180)/360
        ty=(1-np.arcsinh(np.tan(p[:,1]*np.pi/180))/np.pi)/2
        return np.column_stack((tx*side-x0*256,ty*side-y0*256)).round().astype('int32')

    def pixels(name,value=None):
        mat=np.zeros((H,W),np.uint8)
        for props,ring in vectors[name]:
            p=flat(ring)
            if p[:,0].min()>W+6 or p[:,0].max()<-6 or p[:,1].min()>H+6 or p[:,1].max()<-6:continue
            rank=props.get('scalerank',5)
            if name=='roads':
                if rank>max(5,z-1):continue
                beam=int(min(255,max(35,125+(z-9)*12+(5-rank)*16)))
                cv.polylines(mat,[p],False,beam,1,cv.LINE_AA)
            elif name=='rivers_lake_centerlines':
                if rank>z-1:continue
                span=2 if z>=10 and rank<=2 else 1
                strength=int(min(255,max(35,95+(z-7)*18+(5-rank)*24)))
                cv.polylines(mat,[p],False,strength,span,cv.LINE_AA)
            else:cv.fillPoly(mat,[p],255,cv.LINE_AA)
        return mat

    height=np.empty((H,W),np.float32)
    for y in range(y0,y1+1):
        for x in range(x0,x1+1):
            buf=cv.imread(str(CACHE/f"{z}/{x}/{y}.png"),cv.IMREAD_UNCHANGED)
            tile=buf.astype(np.float32)
            r,c=(y-y0)*256,(x-x0)*256
            height[r:r+256,c:c+256]=tile[:,:,2]*256+tile[:,:,1]+tile[:,:,0]/256-32768
    def smooth(array,s):
        if s<5:return cv.GaussianBlur(array,(0,0),s)
        sub=max(1,int(s/2.5))
        mini=cv.resize(array,(W//sub,H//sub),interpolation=cv.INTER_AREA)
        return cv.resize(cv.GaussianBlur(mini,(0,0),s/sub),(W,H),interpolation=cv.INTER_LINEAR)
    def uc(x):return np.clip(x,0,1)
    def blend(c,col,alpha):
        for k,v in enumerate(col):c[:,:,k]+=(v-c[:,:,k])*alpha
    def plus(c,col,alpha):
        for k,v in enumerate(col):c[:,:,k]+=v*alpha
    rng=np.random.default_rng(834+z)
    def noise():return rng.random((H,W),dtype=np.float32)
    def randomField(size):
        w=rng.random((int(H/size)+1,int(W/size)+1),dtype=np.float32)
        return cv.resize(w,(W,H),interpolation=cv.INTER_CUBIC)
    print("geo",z,W,H,round(float(height.min())),round(float(height.max())),flush=True)
    # Relieve actual height with multidirectional raking light and a broad
    # sky-view term. Compress the Himalayas without erasing the lowland hills.
    sea=pixels("land")
    water=1.-sea.astype('f')/255
    lakes=pixels("lakes").astype('f')/255
    rivers=pixels("rivers_lake_centerlines").astype('f')/255
    urban=pixels("urban_areas").astype('f')/255
    roads=pixels("roads").astype('f')/255
    canope=None
    if z>=10:
        # Web Mercator cell centers back to WGS84 for fractional ESA land cover.
        gx=((np.arange(W,dtype='f')+.5+x0*256)/side*360-180-112.8)*4000-.5
        gy=(31.5-np.arctan(np.sinh(np.pi*(1-2*(np.arange(H,dtype='f')+.5+y0*256)/side)))*180/np.pi)*4000-.5
        inside=(gx>=0)&(gx<9599)
        below=(gy>=0)&(gy<5999)
        s,t=np.where(inside)[0][[0,-1]];r,b=np.where(below)[0][[0,-1]]
        dx=np.maximum(0,np.minimum(gx[None,s:t],9599-gx[None,s:t]))
        dy=np.maximum(0,np.minimum(gy[r:b,None],5999-gy[r:b,None]))
        feather=uc(np.minimum(dx,dy)/650)
        src=np.concatenate([np.load(CACHE/f"surface-{i}.npy",mmap_mode="r") for i in range(2)],axis=1)
        stretch=4 if z==10 else 1
        if stretch>1: src=cv.resize(src,(src.shape[1]//stretch,src.shape[0]//stretch),interpolation=cv.INTER_AREA)
        xv,yv=np.meshgrid((gx[s:t]+.5)/stretch-.5,(gy[r:b]+.5)/stretch-.5)
        pixels=cv.remap(src,xv,yv,cv.INTER_LINEAR,borderMode=cv.BORDER_REPLICATE)
        del src,xv,yv
        for i,layer in enumerate([urban,lakes]):
            field=layer[r:b,s:t]
            field+=(pixels[:,:,i].astype('f')/255.-field)*feather
        rivers[r:b,s:t]*=(1-feather)
        canope=np.zeros((H,W),'f')
        canope[r:b,s:t]=pixels[:,:,2].astype('f')/255.*feather
        del pixels,feather
    land=np.maximum(height,0)*np.float32(1-water)
    alt=np.log1p(land/130)
    c=np.zeros((H,W,3),dtype='f')
    # Dark blue lacquer in the valleys, more malachite on the slopes.
    c[:]=[12,44,50]
    blend(c,[26,71,69],uc(alt/2.1))
    blend(c,[42,82,82],uc((alt-2.05)*.59))
    light=np.zeros((H,W),np.float32)
    # Local relief and color separation are computed at each resolution.
    for sigma,proportion,rake in [(.56,.54,4.5),(1.48,.30,5.9),(3.6,.16,8.2)]:
        elevation=smooth(land,sigma)
        heightPower=(elevation+100.)**.59
        strength=(2**((z-7)*.47))*rake*sigma**.48*.087
        dx=cv.Sobel(heightPower,cv.CV_32F,1,0,ksize=3,scale=strength/8)
        dy=cv.Sobel(heightPower,cv.CV_32F,0,1,ksize=3,scale=strength/8)
        steep=1/np.sqrt(dx*dx+dy*dy+1.)
        light+=proportion*((dx*.61+dy*.62+.48)*steep-.48)
        del elevation,heightPower,dx,dy,steep
    crest=np.tanh((alt-smooth(alt,10))*1.9)
    light=light+crest*.21
    # Shadow color and a warm grazing light on high ridges.
    plus(c,(29,55,49),np.minimum(light,0))
    plus(c,(52,82,73),np.maximum(light,0)**1.13)
    plus(c,(46,42,33),uc(light*2.7-.84)*uc((alt-.7)*.54))
    plus(c,(5,10,8),(randomField(14)-.5)*.45+(randomField(4)-.5)*.50+noise()*.74-.37)
    del light,crest
    bank=cv.distanceTransform((sea==0).astype('uint8'),cv.DIST_L2,5)
    blend(c,[5,23,35],water)
    plus(c,[1.8,13,13],np.exp(-bank/78)*water)
    plus(c,[16,43,39],np.exp(-bank/2.8)*water)
    plus(c,[3,8,9],water*(np.cos(bank*1.47)*.31*np.exp(-bank/27)+noise()*.22))
    del bank,sea
    if canope is not None:
        plus(c,(-5,7,1),canope)
        del canope
    if z>=10:
        blend(c,[7,25,40],lakes*.94)
        shore=np.maximum(0,smooth(lakes,3.4)-lakes*.59)
        plus(c,[10,43,63],shore)
        del shore
    else:blend(c,[16,79,89],lakes*.86)
    plus(c,[15,72,72],smooth(rivers,2.0)*.54)
    blend(c,[60,139,142],rivers*.77)
    # A cartographic light texture at Natural Earth urban polygons only.
    # Light points are symbols for settlement, never a population measure.
    highway=roads
    mask=(1.-uc(lakes+rivers))*(1.-water)
    density=smooth(urban,3.9)
    # Roads are generalized. We use them to distribute the amber lighting,
    # never as a second set of flow lines or as a proposed route.
    tracks=highway*(.14+.7*density)*mask
    diffuse=uc(randomField(24)*.61+randomField(7)*.57)
    ambient=(smooth(urban,12)*.4+density*.35+urban*diffuse*.5)*mask
    sparks=uc((noise()-(.69 if z==12 else .80))/(.31 if z==12 else .2))**2*uc((ambient+tracks)*1.6)
    plus(c,[23,14,5],smooth(urban,20))
    if z==12:
        plus(c,[99,62,16],urban*(noise()*.78+.22))
        plus(c,[33,20,2],density)
    plus(c,[56,41,14],ambient*.32+smooth(sparks,2.9)*1.6)
    plus(c,[182,142,69],sparks)
    plus(c,[78,52,21],cv.dilate(sparks,np.ones((2,2),np.uint8))*.44)
    plus(c,[114,85,42],tracks*(noise()+.38))
    plus(c,[176,103,56],smooth(tracks,2.7))
    del sparks,density,urban,water,lakes,rivers,ambient,tracks,mask,highway,diffuse
    c=np.maximum(c,[4,16,18]).clip(0,255).astype(np.uint8)
    # Smooth edge transfer between levels with different slope resolution.
    # Steep transitions would look like a straight boundary behind a city.
    X=np.minimum(np.arange(W),np.arange(W)[::-1])
    Y=np.minimum(np.arange(H),np.arange(H)[::-1])
    t=uc((np.minimum(X[None,:],Y[:,None]).astype('f')-1)/(400 if z>6 else 145))
    mask=(255*t*t*(3-2*t)+.5).astype('uint8')
    rgba=np.concatenate([c[:,:,::-1],mask[:,:,None]],axis=2)
    cv.imwrite(str(out/f"relief-{z}.webp"),rgba,[cv.IMWRITE_WEBP_QUALITY,92])
    thumb=cv.resize(c,(1200,round(H/W*1200)),interpolation=cv.INTER_AREA)
    cv.imwrite(f"tmp/relief-sample-{z}.jpg",thumb[:,:,::-1],[cv.IMWRITE_JPEG_QUALITY,95])
    return dict(zoom=z,ox=x0,oy=y0,nx=x1-x0+1,ny=y1-y0+1)

if __name__=='__main__':
    vectors={name:list(geo(name)) for name in ["land","lakes","urban_areas","rivers_lake_centerlines","roads"]}
    cv.setNumThreads(4)
    for z in [int(x) for x in sys.argv[1:]] or [8,10,6,12]:
        print(tile(z),flush=True);gc.collect()
