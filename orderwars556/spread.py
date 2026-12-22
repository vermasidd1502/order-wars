"""python3 spread.py [days]   -> data/spread_<day>.js and results/spread.js: how elastic the bid-ask spread is, for QQQ on Nasdaq and NQ on CME.
Stretch: each minute's average spread against how far the price ranged in that minute (both in bp). Elasticity is the slope of log spread on log range: 0.4 means twice the range goes with 2^0.4 = 1.32 times the spread. It describes; it does not say which causes which.
Snap back: a stretch starts when the spread reaches twice its usual width (and at least two ticks more). Usual is the median of the five minutes before. It has snapped back at the first quote within 1.25 times usual, or one tick more if that is wider.
Every quote is used, with nanosecond times. data/ stays here; results/spread.js holds one line of averages a day."""
import sys, time; from concurrent.futures import ProcessPoolExecutor; from engine import *
AT=np.array([0,.01,.02,.05,.1,.2,.5,1,2,5,10,20,50,100,200,500,1000,2000,5000])*MS; AT=AT.astype(np.int64)     # when the spread is looked at after a stretch starts
EDGE=np.r_[0,10**np.arange(-3,4.01,.1)]*MS                                                                    # snap-back times in boxes, ten to each factor of ten, from 1 microsecond to 10 seconds
def load(day,s,lo,hi):
    fut=s=="NQ"; c=("bid_px_00","ask_px_00") if fut else ("bid_px","ask_px"); k="cme_quotes" if fut else "nasdaq"
    if not has(k,day): return None
    t=rd(k,day,["ts_event_ns",*c],(F("symbol")==s)&(T>=lo)&(T<hi)&(F("bid_px_00")>0 if fut else F("type")=="Q")); x=num(t,"ts_event_ns",pa.int64()); o=np.argsort(x,kind="stable"); x,b,a=x[o],num(t,c[0])[o],num(t,c[1])[o]; k=(b>0)&(a>b); x,b,a=x[k],b[k],a[k]
    if len(x)<1000: return None
    l=np.r_[x[1:]!=x[:-1],True]; x,b,a=x[l],b[l],a[l]; l=np.r_[True,(b[1:]!=b[:-1])|(a[1:]!=a[:-1])]; return x[l],b[l],a[l]
def measure(q,lo,hi,tick):
    x,b,a=q; m=(a+b)/2; sp=np.round((a-b)/tick).astype(np.int64); w=np.diff(np.r_[x,hi]).astype(float); mi=((x-lo)//(60*S)).astype(int); bp=(a-b)/m*1e4
    W=np.bincount(mi,w,390); av=np.bincount(mi,bp*w,390)/np.maximum(W,1); st=np.searchsorted(x,lo+np.arange(390)*60*S); en=np.r_[st[1:],len(x)]; rg=np.array([1e4*(m[max(0,i-1):j].max()/m[max(0,i-1):j].min()-1) if j>i else np.nan for i,j in zip(st,en)])
    G=np.arange(lo+50*MS,hi+1,50*MS); g=sp[np.maximum(np.searchsorted(x,G-1,"right")-1,0)]; us=np.array([np.nan]+[max(1.,float(np.median(g[max(0,i*1200-6000):i*1200]))) for i in range(1,390)])
    u=us[mi]; far=sp>=np.maximum(2*u,u+2); near=sp<=np.maximum(1.25*u,u+1); n=np.zeros(78,int); P=np.zeros((78,len(AT))); H=np.zeros((78,len(EDGE)),int); N=np.flatnonzero(near); FA=np.flatnonzero(far); i=0; starts=[]
    while True:                                                     # one stretch at a time: the next starts only after this one has snapped back
        k=np.searchsorted(FA,i)
        if k==len(FA): break
        s=FA[k]; r=np.searchsorted(N,s,"right"); e=N[r] if r<len(N) else len(x); starts.append((s,e)); i=e
        if e==len(x): break
    for s,e in starts:
        q5=int((x[s]-lo)//(300*S)); d=(x[e] if e<len(x) else hi)-x[s]
        if x[s]+AT[-1]>=hi: continue
        n[q5]+=1; H[q5,min(len(EDGE)-1,np.searchsorted(EDGE,d,"right")-1)]+=1; P[q5]+=sp[np.searchsorted(x,x[s]+AT,"right")-1]/u[s]
    return dict(m=[[round(float(v),3),round(float(r),3)] if np.isfinite(r) and v>0 else None for v,r in zip(av,rg)],usual=[None if not np.isfinite(v) else round(float(v),1) for v in us],tick=tick,n=n.tolist(),path=[[round(float(v),2) for v in r] for r in P],back=H.tolist())
def slope(m):
    z=np.array([v for v in m if v and v[0]>0 and v[1]>0]); x,y=np.log(z[:,1]),np.log(z[:,0]); return float(np.cov(x,y)[0,1]/x.var(ddof=1)),float(np.corrcoef(x,y)[0,1]),float(np.median(z[:,0]))
def middle(h):
    """the median of times already put into boxes"""
    h=np.asarray(h,float); c=np.cumsum(h)
    if not c[-1]: return None
    i=int(np.searchsorted(c,c[-1]/2)); a=max(EDGE[i],EDGE[1]/2); b=EDGE[i+1] if i+1<len(EDGE) else EDGE[-1]; return float(a*(b/a)**((c[-1]/2-(c[i]-h[i]))/h[i]))/MS
def one(day):
    t0=time.time(); lo,hi=ns(day,"09:30:00"),ns(day,"16:00:00"); o={}
    for s,tick in (("QQQ",.01),("NQ",.25)):
        q=load(day,s,lo,hi)
        if q is not None: o[s]=measure(q,lo,hi,tick)
    js(f"spread_{day}","SPREAD",day,clean(o)); return day,time.time()-t0,{s:summary(v) for s,v in o.items()}
def summary(v): e,r,md=slope(v["m"]); b=middle(np.sum(v["back"],0)); p=np.sum(v["path"],0)/max(1,sum(v["n"])); return dict(e=round(e,3),r=round(r,3),bp=round(md,3),n=int(sum(v["n"])),back=None if b is None else float(f"{b:.3g}"),path=[round(float(x),2) for x in p])
def index():
    R={}
    for f in sorted(glob.glob(HERE+"/data/spread_2*.js")): x=open(f).read(); d=os.path.basename(f)[7:15]; R[d]={s:summary(v) for s,v in json.loads(x[x.index("]=")+2:-2]).items()}
    open(HERE+"/results/spread.js","w").write("// Averages for whole days only: no prices, quotes or times. Written by spread.py.\nwindow.SPREADDAYS="+json.dumps(dict(at=(AT/MS).tolist(),edge=[float(f"{v:.4g}") for v in EDGE/MS],day=R),separators=(",",":"),allow_nan=False)+";\n"); print("results/spread.js",len(R),"days")
if __name__=="__main__":
    days=sys.argv[1:] or [d for d in all_days() if not os.path.exists(f"{HERE}/data/spread_{d}.js")]
    with ProcessPoolExecutor(int(os.environ.get("WORKERS",2))) as ex:
        for d,s,o in ex.map(one,days): print(d,f"{s:.0f} s",{k:{a:b for a,b in v.items() if a!="path"} for k,v in o.items()},flush=True)
    index()
