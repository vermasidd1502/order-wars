"""python3 tape.py [days]   -> data/tape_<day>.js (QQQ) and data/tapenq_<day>.js (NQ futures): every trade of the day for the live chart on the One screen.
Real trades, so the files stay in data/ and never go to GitHub. Trades at the same price, side and millisecond are one dot.
Packed as base64 varints: trades = [ms since the last one, price change, size*4+side], quotes = [50 ms steps since the last one, bid change, ask minus bid]. side: 0 buyer hit the ask, 1 seller hit the bid, 2 hidden order, 3 side unknown."""
import sys, time, base64; from concurrent.futures import ProcessPoolExecutor; from engine import *; import picture as P
def varint(cols,signed):
    """columns of integers -> one byte string, row by row, seven bits a byte; signed columns are zigzagged first"""
    a=np.column_stack([np.where(c>=0,2*c,-2*c-1) if s else c for c,s in zip(cols,signed)]).astype(np.uint64).ravel()
    if not len(a): return ""
    n=np.ones(len(a),int)
    for k in range(1,6): n+=a>=(np.uint64(1)<<np.uint64(7*k))
    end=np.cumsum(n); st=end-n; o=np.zeros(end[-1],np.uint8)
    for k in range(6): h=n>k; o[st[h]+k]=((a[h]>>np.uint64(7*k))&np.uint64(127)).astype(np.uint8)|np.where(n[h]>k+1,128,0).astype(np.uint8)
    return base64.b64encode(o.tobytes()).decode()
def pack(t,price,size,sd,lo,unit):
    """t in ns, sd as in engine.messages (1, -1, 2, else unknown)"""
    ms=(t-lo)//MS; p=np.round(price/unit).astype(np.int64); c=np.select([sd==1,sd==-1,sd==2],[0,1,2],3).astype(np.int64); z=size.astype(np.int64)
    if not len(ms): return dict(n=0,p0=0,b="")
    new=np.r_[True,(ms[1:]!=ms[:-1])|(p[1:]!=p[:-1])|(c[1:]!=c[:-1])]; a=np.flatnonzero(new); z=np.add.reduceat(z,a); ms,p,c=ms[a],p[a],c[a]
    return dict(n=len(a),p0=int(p[0]),b=varint([np.diff(np.r_[0,ms]),np.diff(np.r_[p[0],p]),z*4+c],[0,1,0]))
def pack_quotes(t,bid,ask,lo,hi,unit,step=50*MS):
    """best bid and ask on a 50 ms grid, only where one of them changed"""
    k=(bid>0)&(ask>bid); t,bid,ask=t[k],bid[k],ask[k]; G=np.arange(lo+step,hi+1,step); i=np.searchsorted(t,G-1,"right")-1; g=np.flatnonzero(i>=0); i=i[g]
    if not len(g): return dict(n=0,b0=0,step=step//MS,b="")
    b,a=np.round(bid[i]/unit).astype(np.int64),np.round(ask[i]/unit).astype(np.int64); h=np.flatnonzero(np.r_[True,(b[1:]!=b[:-1])|(a[1:]!=a[:-1])]); g,b,a=g[h]+1,b[h],a[h]
    return dict(n=len(g),b0=int(b[0]),step=step//MS,b=varint([np.diff(np.r_[0,g]),np.diff(np.r_[b[0],b]),a-b],[0,1,0]))
def tape(day,Q,lo,hi,unit,ev,sym):
    tq,q,tt,tr=Q; r=(tt>=lo)&(tt<hi); return dict(day=day,sym=sym,unit=unit,t=pack(tt[r],tr[r,1],tr[r,2],tr[r,0],lo,unit),q=pack_quotes(tq,q[:,0],q[:,2],lo,hi,unit),ev=ev)
def one(day):
    t0=time.time(); lo,hi,Q,I,N=P.load_day(day); f=f"{HERE}/data/pic_{day}.js"; x=open(f).read(); typ=json.loads(x[x.index("]=")+2:-2])["typ"]
    G=np.arange(lo+S,hi+1,S); mt,mm,_=mids(Q[0],Q[1][:,0],Q[1][:,2]); mid=asof(mt,mm,G-1); mid=np.where(np.isfinite(mid),mid,mm[0]); ev=P.patterns(lo,hi,Q,I,N,typ,G,mid)      # the same patterns as picture.py, but all of them, not only the largest. The QQQ chart also gets NQ's icebergs, as time marks
    a=js(f"tape_{day}","OWTICKS",day,tape(day,Q,lo,hi,.0001,[e for e in ev if e[7]!="NQ" or e[1]=="ice"],"QQQ")); b=js(f"tapenq_{day}","OWTICKSNQ",day,tape(day,N,lo,hi,.25,[e for e in ev if e[7]=="NQ"],"NQ")) if N else 0
    return day,time.time()-t0,a/1e6,b/1e6,P.count(ev)
if __name__=="__main__":
    days=sys.argv[1:] or [d for d in all_days() if not os.path.exists(f"{HERE}/data/tape_{d}.js")]
    with ProcessPoolExecutor(int(os.environ.get("WORKERS",2))) as ex:
        for d,s,a,b,c in ex.map(one,days): print(f"{d}  {s:.0f} s  QQQ {a:.1f} MB  NQ {b:.1f} MB  {c}",flush=True)
