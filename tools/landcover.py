"""Download open ESA WorldCover and sample the middle Yangtze river plain.
The two 2021 tiles drive map lighting and water texture only.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import Request,urlopen
from terrain_source import CACHE
import os

def save(e):
    name="ESA_WorldCover_10m_2021_v200_N30E"+str(e)+"_Map.tif"
    path=CACHE/name
    if path.is_file():return path
    addr='https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/'+name
    with urlopen(Request(addr,headers={"User-Agent":"Local-cartography/1.0"}),timeout=130) as res:
        temp=path.with_suffix('.part')
        total=0
        with temp.open('wb') as out:
            while data:=res.read(1024*512):
                out.write(data)
                total+=len(data)
        assert total>10**8 and total==int(res.headers.get('Content-Length',total))
        temp.replace(path)
        print(name,total,flush=True)
    return path
if __name__=='__main__':
    with ThreadPoolExecutor(max_workers=2) as pool: paths=list(pool.map(save,[111,114]))
    import numpy as np
    import rasterio
    from rasterio.windows import Window
    for i,path in enumerate(paths):
        with rasterio.open(path) as f:
            print(f.shape,f.bounds,f.crs)
            target=CACHE/('surface-'+str(i)+'.npy')
            # Cache 1.2 degrees on each side of 114E in short strips. Aggregate
            # 10 m land-cover fractions instead of converting roads to solid blocks.
            result=np.zeros((6000,4800,3),np.uint8)
            for y in range(0,18000,600):
                data=f.read(1,window=Window(21600 if i==0 else 0,18000+y,14400,600))
                for j,k in enumerate([50,80,10]):
                    sel=(data==k)
                    footprint=sel.reshape(200,3,4800,3).mean(axis=(1,3),dtype='f')
                    result[y//3:y//3+200,:,j]=(footprint*255+.5).astype('uint8')
            np.save(target,result)
            print(i,result.mean(axis=(0,1)),flush=True)
