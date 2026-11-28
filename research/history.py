"""Fetch confirmed OKX BTC perpetual bars for the fixed evaluation window."""
import concurrent.futures
import datetime as dt
import json
import sys
import time
import subprocess
from pathlib import Path

DAY = 86400000
END = int(dt.datetime(2026, 11, 28, tzinfo=dt.timezone.utc).timestamp()*1000)
START = END - 365*DAY
INTERVALS = {'15m':900000, '1H':3600000, '4H':14400000, '1Dutc':DAY}
OUT = Path(sys.argv[1])
OUT.mkdir(exist_ok=True)
def page(job):
    bar, end = job
    url = f'https://www.okx.com/api/v5/market/history-candles?instId=BTC-USDT-SWAP&bar={bar}&after={end}&limit=300'
    for attempt in range(5):
        try:
            cache = OUT / f'{bar}-{end}.json'
            if cache.exists(): data = json.loads(cache.read_text())
            else:
                raw = subprocess.check_output(['curl','-fLsS','--max-time','22',url])
                data = json.loads(raw)['data']
                if data: cache.write_text(json.dumps(data))
            if not data: raise ValueError('empty')
            return [(int(r[0]), [int(r[0]),*map(float,r[1:6]),1]) for r in data if r[8]=='1']
        except Exception:
            if attempt==4: raise
            time.sleep(1+attempt)
jobs=[]
for bar,step in INTERVALS.items():
    jobs.extend((bar,t) for t in range(END,START-600*step,-300*step))
data={k:{} for k in INTERVALS}
with concurrent.futures.ThreadPoolExecutor(8) as pool:
    for (bar,_),result in zip(jobs,pool.map(page,jobs)):
        data[bar].update(result)
for bar,step in INTERVALS.items():
    rows=[data[bar][i] for i in range(START-600*step,END,step)]
    (OUT/(bar+'.json')).write_text(json.dumps(rows,separators=(',',':')))
    print(bar,len(rows))
