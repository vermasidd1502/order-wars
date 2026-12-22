"""python3 memory.py   -> results/memory.js: the pod's day memory and record book.
Reads only summary files (results/results.js and results/patterns.js), so the output holds day-level numbers only and is safe to publish.
Every day is compared only with the days before it, as if the pod learned one day at a time:
what stood out, records broken, the most similar earlier days, and a simple forecast of the next day's volatility that is scored as days go by."""
import os, re, json, math, datetime as D
HERE = os.path.dirname(os.path.abspath(__file__))

def js(path, name):
    s = open(path).read()
    i = s.index("window." + name)
    j = s.index("=", i) + 1
    while s[j].isspace(): j += 1
    return json.JSONDecoder().raw_decode(s, j)[0]

# name, label, unit, how to read a high value, getter
def hid(r, P, d):
    v, h = sum(P["vol"].get(d, [])), sum(P["hid"].get(d, []))
    return 100 * h / v if v else None

METRICS = [
    ("vol", "QQQ volatility", "%", "busy", lambda r, P, d: r["vol"]),
    ("range", "QQQ high-low range", "%", "wide", lambda r, P, d: r["range"]),
    ("move", "QQQ open-to-close move", "%", "up", lambda r, P, d: r["move"]),
    ("bursts", "NQ bursts", "", "many", lambda r, P, d: r["bursts"]),
    ("react_ms", "QQQ reaction to NQ", "ms", "slow", lambda r, P, d: r["react_ms"]),
    ("nq_msgs", "NQ messages", "", "many", lambda r, P, d: r["stats"]["NQ"]["messages"]),
    ("nq_spread", "NQ spread", "bp", "wide", lambda r, P, d: r["stats"]["NQ"].get("spread_bps")),
    ("ndq_spread", "Nasdaq QQQ spread", "bp", "wide", lambda r, P, d: r["stats"]["NASDAQ"].get("spread_bps")),
    ("ndq_buy", "Nasdaq buyer share", "%", "buyers", lambda r, P, d: 100 * r["stats"]["NASDAQ"]["buy_share"] if r["stats"]["NASDAQ"].get("buy_share") is not None else None),
    ("iex_msgs", "IEX messages", "", "many", lambda r, P, d: r["stats"]["IEX"]["messages"]),
    ("hidden", "Hidden share of Nasdaq volume", "%", "high", hid),
]
PAT = {"NQ ice": "NQ iceberg-like refills", "Nasdaq ice": "Nasdaq iceberg-like refills", "Nasdaq hidden": "Nasdaq large hidden orders",
       "IEX ghost": "IEX vanishing walls", "Nasdaq absorb": "Nasdaq absorption", "NQ sweep": "NQ sweeps", "Nasdaq sweep": "Nasdaq sweeps"}
FP = ["vol", "range", "bursts", "react_ms", "nq_msgs", "nq_spread", "ndq_spread", "iex_msgs", "hidden", "NQ ice", "Nasdaq sweep", "NQ sweep", "IEX ghost"]

def mean_sd(xs):
    xs = [x for x in xs if x is not None]
    if len(xs) < 2: return None, None
    m = sum(xs) / len(xs); s = math.sqrt(sum((x - m) ** 2 for x in xs) / (len(xs) - 1))
    return m, s or None

def main():
    R = js(HERE + "/results/results.js", "RESULTS")["day"]
    P = js(HERE + "/results/patterns.js", "PATTERNS") if os.path.exists(HERE + "/results/patterns.js") else {"keys": [], "n": {}, "vol": {}, "hid": {}}
    days = sorted(R)
    names = {m[0]: (m[1], m[2], m[3]) for m in METRICS}
    for k, lab in PAT.items():
        if k in P["keys"]: names[k] = (lab, "", "many")
    val = {d: {} for d in days}
    for d in days:
        for k, _, _, _, f in METRICS:
            try: v = f(R[d], P, d)
            except KeyError: v = None
            val[d][k] = None if v is None else round(v, 4)
        for k in PAT:
            if k in P["keys"]: val[d][k] = None if k.startswith("NQ ") and val[d]["bursts"] is None else P["n"][k].get(d)     # no futures file that day: unknown, not zero
    keys = list(names)
    book, mem, best = [], {}, {}
    score = {"memory": [], "naive": []}
    for i, d in enumerate(days):
        prev = days[:i]; o = {"day": d, "standout": [], "records": [], "like": []}
        # what stood out against the days before
        if len(prev) >= 5:
            zs = []
            for k in keys:
                v = val[d][k]; m, s = mean_sd([val[p][k] for p in prev])
                if v is None or m is None: continue
                z = (v - m) / s
                rank = 1 + sum(1 for p in prev if val[p][k] is not None and val[p][k] > v)
                zs.append((abs(z), k, round(z, 2), rank, round(m, 4)))
            zs.sort(reverse=True)
            o["standout"] = [dict(k=k, z=z, rank=r, of=len(prev) + 1, usual=m) for _, k, z, r, m in zs[:4] if abs(z) >= 1.5]
            # most similar earlier days, on the fingerprint scaled by the earlier days only
            sc = {}
            for k in FP:
                m, s = mean_sd([val[p].get(k) for p in prev])
                if m is not None: sc[k] = (m, s)
            def dist(a, b):
                t, n = 0, 0
                for k, (m, s) in sc.items():
                    x, y = val[a].get(k), val[b].get(k)
                    if x is None or y is None: continue
                    t += ((x - y) / s) ** 2; n += 1
                return math.sqrt(t / n) if n else 99
            full = [k for k in sc if val[d].get(k) is not None]
            near = sorted([p for p in prev if all(val[p].get(k) is not None for k in full)], key=lambda p: dist(d, p))[:3]     # only days measured on everything this day has, so gaps in the data cannot look like similarity
            o["like"] = [dict(day=p, dist=round(dist(d, p), 2),
                              same=[k for k in sc if val[d].get(k) is not None and val[p].get(k) is not None and abs(val[d][k] - val[p][k]) / sc[k][1] < .5][:4]) for p in near]
            # forecast: tomorrow's volatility = what followed the most similar earlier days; compare with "same as today"
            nxt = [val[days[days.index(p) + 1]]["vol"] for p in near if days.index(p) + 1 < i]
            if nxt and i + 1 < len(days):
                f = sum(nxt) / len(nxt); a = val[days[i + 1]]["vol"]
                o["forecast"] = dict(vol=round(f, 3), naive=val[d]["vol"], actual=a)
                score["memory"].append(abs(f - a)); score["naive"].append(abs(val[d]["vol"] - a))
        # records so far (first 5 days only set the starting marks)
        for k in keys:
            v = val[d][k]
            if v is None: continue
            hi = names[k][2] != "slow"
            b = best.get(k)
            if b is None or (v > b[1] if hi else v < b[1]):
                if b is not None and i >= 5: o["records"].append(dict(k=k, v=v, old=b[1], oldday=b[0]))
                best[k] = (d, v)
        mem[d] = o
    rec = {k: dict(day=b[0], v=b[1]) for k, b in best.items()}
    lo = {k: (max if names[k][2] == "slow" else min)(((d, val[d][k]) for d in days if val[d][k] is not None), key=lambda x: x[1], default=None) for k in keys}     # the other end of each record
    n = len(score["memory"])
    out = dict(note="Day memory: day-level summary numbers only. Each day is compared only with earlier days.",
               days=days, names=names, values=val, memory=mem, record=rec, low={k: dict(day=v[0], v=v[1]) for k, v in lo.items() if v},
               score=dict(n=n, memory=round(sum(score["memory"]) / n, 3) if n else None, naive=round(sum(score["naive"]) / n, 3) if n else None,
                          wins=sum(1 for a, b in zip(score["memory"], score["naive"]) if a < b)),
               built=D.date.today().isoformat())
    open(HERE + "/results/memory.js", "w").write("window.MEMORY=" + json.dumps(out, separators=(",", ":")) + ";\n")
    s = out["score"]
    print("results/memory.js", len(days), "days;", "forecast error memory", s["memory"], "vs same-as-today", s["naive"], "; memory better on", s["wins"], "of", s["n"])

if __name__ == "__main__":
    main()
