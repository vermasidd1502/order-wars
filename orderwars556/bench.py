"""python3 bench.py [days]   -> data/bench_<day>.js: what the One screen compares QQQ with. Real prices, so it stays in data/ and never goes to GitHub.
Mid prices once a minute for each benchmark symbol, NQ bursts per minute, and NQ's best bid and ask once a second for the ladder."""
import sys, time; from concurrent.futures import ProcessPoolExecutor; from engine import *
SYMS="QQQ NQ ES TQQQ SQQQ NVDA AAPL MSFT AMZN META GOOGL TSLA AVGO".split()
def quotes(day,s,lo,hi):
    fut=s in ("NQ","ES"); c=("bid_px_00","ask_px_00","bid_sz_00","ask_sz_00") if fut else ("bid_px","ask_px","bid_sz","ask_sz")
    if fut and not has("cme_quotes",day): return None
    t=rd("cme_quotes" if fut else "nasdaq",day,["ts_event_ns",*c],(F("symbol")==s)&(T>=lo-60*S)&(T<=hi)&(F("bid_px_00")>0 if fut else F("type")=="Q")); x=num(t,"ts_event_ns",pa.int64()); o=np.argsort(x,kind="stable")
    return (x[o],*(num(t,k)[o] for k in c)) if len(x) else None
def minutes(x,b,a,lo,hi):
    """mid price one second after the open, then at the end of every minute"""
    t,m,_=mids(x,b,a); return [None if not np.isfinite(v) else round(float(v),4) for v in asof(t,m,np.r_[lo+S,np.arange(lo+60*S,hi+1,60*S)]-1)] if len(t) else None
def seconds(x,b,a,bs,as_,lo,hi,tick=.25):
    """NQ's best bid and ask at the end of every second, as whole ticks, bid as differences"""
    k=(b>0)&(a>b); x,b,a,bs,as_=x[k],b[k],a[k],bs[k],as_[k]; i=np.maximum(np.searchsorted(x,np.arange(lo+S,hi+1,S)-1,"right")-1,0); B=np.round(b[i]/tick).astype(np.int64)
    return dict(tick=tick,bid=[int(B[0])]+np.diff(B).tolist(),gap=np.round((a[i]-b[i])/tick).astype(int).tolist(),bs=bs[i].astype(int).tolist(),az=as_[i].astype(int).tolist())
def bench_day(day):
    lo,hi=ns(day,"09:30:00"),ns(day,"16:00:00"); o=dict(day=day,sym={},burst=None,nq=None)
    for s in SYMS:
        q=quotes(day,s,lo,hi)
        if q is None: continue
        m=minutes(q[0],q[1],q[2],lo,hi)
        if m: o["sym"][s]=m
        if s=="NQ" and m: o["nq"]=seconds(*q,lo,hi)
    f=f"{HERE}/data/day_{day}.js"
    if os.path.exists(f): x=open(f).read(); o["burst"]=json.loads(x[x.index("]=")+2:-2]).get("burst_min")
    return o
def index():
    """data/benchdays.js: yesterday's last price, and how far QQQ usually is from its open by each time of day (earlier days only)"""
    prev,use,last,A={}, {},None,[]
    for f in sorted(glob.glob(HERE+"/data/bench_2*.js")):
        x=open(f).read(); q=json.loads(x[x.index("]=")+2:-2])["sym"].get("QQQ"); d=os.path.basename(f)[6:14]
        if not q: continue
        if last: prev[d]=last
        if len(A)>=5: use[d]=[round(float(v),4) for v in np.nanmean(A,0)]
        z=np.array([np.nan if v is None else v for v in q],float); A.append(np.abs(100*(z/z[np.isfinite(z)][0]-1))[::5]); last=float(z[np.isfinite(z)][-1])
    open(HERE+"/data/benchdays.js","w").write("window.BENCHPREV="+json.dumps(prev)+";window.USUAL="+json.dumps(use,separators=(",",":"))+";\n"); print("data/benchdays.js",len(A),"days")
def one(day): t=time.time(); js(f"bench_{day}","BENCH",day,clean(bench_day(day))); return day,time.time()-t
if __name__=="__main__":
    days=sys.argv[1:] or [d for d in all_days() if not os.path.exists(f"{HERE}/data/bench_{d}.js")]
    with ProcessPoolExecutor(int(os.environ.get("WORKERS",3))) as ex:
        for d,s in ex.map(one,days): print(d,f"{s:.0f} s",flush=True)
    index()
