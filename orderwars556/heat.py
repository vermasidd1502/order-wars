"""python3 heat.py [days]   -> results/patterns.js: heatmaps of order patterns (icebergs, hidden orders, sweeps, vanishing walls, absorption).
Only counts and averages are saved, never prices or single messages, so the file is safe to publish with the other results.
Per day it uses the same pattern rules as picture.py (Close-up and Big Picture), so every screen agrees."""
import sys, os, json, glob, time; from concurrent.futures import ProcessPoolExecutor
from picture import *
H=[MS,10*MS,100*MS,S,10*S,60*S]; HN=["1 ms","10 ms","100 ms","1 s","10 s","1 min"]; BIN=5*60*S; NB=78; SZ=16; CO=S; NRAND=3000
WORK=HERE+"/data/heat"
def key(e): return e[7]+" "+e[1]
def sign(e): return e[2] if e[1] in ("sweep","ice","absorb","ghost") and e[2] else 0     # sweeps: side that took; icebergs and absorption: side that held; vanishing walls: side the wall was on
def one_day(day):
    t0=time.time(); lo,hi,Q,I,N=load_day(day); f=frames(lo,hi,Q,I); z=np.r_[f[4][1].ravel(),f[5][1].ravel()]; typ=float(np.median(z[z>0])) if (z>0).any() else 100.
    ev=patterns(lo,hi,Q,I,N,typ,f[0],f[1]); tq,q=Q[0],Q[1]; ok=(q[:,0]>0)&(q[:,2]>q[:,0]); tq,mq=tq[ok],(q[ok,0]+q[ok,2])/2
    mid=lambda t:mq[np.clip(np.searchsorted(tq,t,"right")-1,0,len(mq)-1)]
    o=dict(day=day,tod={},size={},resp={},co={},n={})
    tt,tr=Q[2],Q[3]; g=(tt>=lo)&(tt<hi); b=np.minimum((tt[g]-lo)//BIN,NB-1); v=tr[g,2]
    o["vol"]=np.bincount(b,v,NB).round().astype(int).tolist(); o["hid"]=np.bincount(b,v*(tr[g,0]==2),NB).round().astype(int).tolist()     # Nasdaq volume, and the part traded against hidden orders
    by={}
    for e in ev: by.setdefault(key(e),[]).append(e)
    for k,l in by.items():
        t=np.array([x[0]+(x[6] if x[1]=="sweep" else 0) for x in l],np.int64); s=np.array([sign(x) for x in l]); v=np.array([max(1,x[4]) for x in l],float)
        o["n"][k]=len(l); o["tod"][k]=np.bincount(np.minimum(t//BIN,NB-1),minlength=NB).tolist(); o["size"][k]=np.bincount(np.minimum(np.log2(v).astype(int),SZ-1),minlength=SZ).tolist()
        T=lo+t; m0=mid(T); r=[]
        for h in H:
            g=(T+h<hi); d=1e4*(mid(T[g]+h)-m0[g])/m0[g]; sg=s[g]
            r.append([float((d*sg)[sg!=0].sum()),int((sg!=0).sum()),float(np.abs(d).sum()),int(g.sum())])     # signed sum, signed count, size of move sum, count
        o["resp"][k]=r
    R=np.sort(np.random.default_rng(int(day)).integers(lo,hi-60*S,NRAND)); m0=mid(R); o["base"]=[[0.,0,float(np.abs(1e4*(mid(R+h)-m0)/m0).sum()),NRAND] for h in H]
    span=(hi-lo)/S
    for a,la in by.items():                                   # does pattern b follow pattern a within one second more often than chance?
        ta=np.array([x[0] for x in la],np.int64); o["co"][a]={}
        for b,lb in by.items():
            tb=np.sort(np.array([x[0] for x in lb],np.int64)); obs=int((np.searchsorted(tb,ta+CO,"right")-np.searchsorted(tb,ta,"right")).sum())
            o["co"][a][b]=[obs,len(ta)*len(tb)*(CO/S)/span]
    json.dump(o,open(f"{WORK}/{day}.json","w")); print(day,len(ev),f"{time.time()-t0:.0f} s",flush=True); return day
def merge():
    F=sorted(glob.glob(WORK+"/*.json")); D=[json.load(open(f)) for f in F]; keys=sorted({k for d in D for k in d["n"]})
    P=dict(note="Counts and averages only. Same pattern rules as the Close-up. Response = QQQ mid move in bps after the pattern, signed toward the side that took (sweep), held (iceberg, absorption) or showed the wall (vanishing wall).",
           days=[d["day"] for d in D],keys=keys,horizons=HN,bins=NB,tod={k:{d["day"]:d["tod"].get(k,[0]*NB) for d in D} for k in keys},
           size={k:np.sum([d["size"].get(k,[0]*SZ) for d in D],0).tolist() for k in keys},n={k:{d["day"]:d["n"].get(k,0) for d in D} for k in keys},vol={d["day"]:d["vol"] for d in D},hid={d["day"]:d["hid"] for d in D})
    P["resp"]={k:[[round(sum(d["resp"][k][i][j] for d in D if k in d["resp"]),3) for j in range(4)] for i in range(len(H))] for k in keys}
    P["base"]=[[round(sum(d["base"][i][j] for d in D),3) for j in range(4)] for i in range(len(H))]
    # chance = b's own rate in the same five-minute box of the same day, so busy times do not count as "following"
    loc=lambda a,b:sum(float(np.dot(d["tod"].get(a,[0]*NB),d["tod"].get(b,[0]*NB)))*(CO/BIN) for d in D)
    P["co"]={a:{b:[sum(d["co"].get(a,{}).get(b,[0,0])[0] for d in D),round(loc(a,b),2)] for b in keys} for a in keys}
    open(HERE+"/results/patterns.js","w").write("// Order patterns across all days: counts and averages only, no prices.\nwindow.PATTERNS="+json.dumps(P,separators=(",",":"))+";\n"); print("results/patterns.js",len(D),"days",keys)
if __name__=="__main__":
    os.makedirs(WORK,exist_ok=True); days=sys.argv[1:] or [os.path.basename(f)[4:12] for f in sorted(glob.glob(HERE+"/data/pic_2*.js"))]
    todo=[d for d in days if not os.path.exists(f"{WORK}/{d}.json")]
    with ProcessPoolExecutor(int(os.environ.get("WORKERS",3))) as x: list(x.map(one_day,todo))
    merge()
