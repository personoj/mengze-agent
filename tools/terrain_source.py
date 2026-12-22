"""Download only public elevation samples and public-domain cartographic data.
The application uses the resulting offline relief, not this preparation script.
Run from workspace with Python after reading public/flow/地理资料.txt.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import Request, urlopen
import json, sys, time, math

CACHE = Path("tmp/relief-input")
# Web Mercator tiles in three nested scales around the field of study
LEVELS = {
    6: (44, 20, 56, 31),
    8: (201, 97, 216, 111),
    10: (827, 413, 843, 425),
    12: (3338, 1670, 3354, 1685),
}
NE = ["rivers_lake_centerlines", "lakes", "urban_areas", "land", "roads"]

def fetch(job):
    handle, destination, kind = job
    if destination.is_file() and destination.stat().st_size > 0:
        return 0
    destination.parent.mkdir(exist_ok=True, parents=True)
    for attempt in range(4):
        try:
            with urlopen(Request(handle, headers={"User-Agent":"Mengze-local-geodata/1.0"}),timeout=35) as response:
                data=response.read()
            if kind=="elevation": assert data.startswith(b"\x89PNG")
            else: assert b"FeatureCollection" in data[:2048]
            destination.write_bytes(data)
            return len(data)
        except Exception as error:
            if attempt==3:
                print(destination, str(error)[:90], flush=True)
                return -1
            time.sleep(1.8+attempt*1.2)

def jobs():
    for key in NE:
        name="ne_10m_"+key+".geojson"
        yield "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"+name, CACHE/name, "vector"
    for z in [12,8,10,6]:
        x0,y0,x1,y1=LEVELS[z]
        for y in range(y0,y1+1):
            for x in range(x0,x1+1):
                key=f"{z}/{x}/{y}.png"
                yield "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/"+key, CACHE/key, "elevation"

if __name__=="__main__":
    bundle = list(jobs())
    done=failed=total=0
    with ThreadPoolExecutor(max_workers=6) as pool:
        for result in pool.map(fetch, bundle):
            done+=1
            if result<0: failed+=1
            else: total+=result
            if done%60==0 or done==len(bundle): print(done, "/", len(bundle), "retrieved", round(total/1e6,1), "MB. missing",failed,flush=True)
    if failed: sys.exit(1)
