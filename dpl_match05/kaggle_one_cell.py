import pandas as pd, numpy as np, json, os
# auto-find the competition files anywhere under /kaggle/input (or the current folder)
def find_data():
    for root in ['/kaggle/input', '/kaggle', '.', '..']:
        for dp, dn, fn in os.walk(root, followlinks=True):
            if 'stream_alpha.csv' in fn: return dp
    print('Files visible under /kaggle/input:')
    for dp, dn, fn in os.walk('/kaggle/input', followlinks=True): print(dp, fn[:10])
    raise FileNotFoundError('stream_alpha.csv not found: attach the competition data via "+ Add Input"')
DATA = find_data()
OUT = '/kaggle/working/submission.csv' if os.path.isdir('/kaggle/working') else 'submission.csv'
print('DATA =', DATA, '| OUT =', OUT)
# ---------------- CONFIG (tune these) ----------------
TOL0       = 0.03   # |beta-alpha|/alpha (INR) <= TOL0 -> 0 (clean)
TOL1       = 0.08   # TOL0 < drift <= TOL1             -> 1 (dispute); above -> 2 (quarantine)
LAG_BETA_Q = 10**9  # beta lag bump (disabled: not supported by leaderboard feedback)
USE_REGIME = False  # True = measure drift from node x period median (scored 0.39 -> keep False)
OUT_WIN_BUMP = False  # bump class when entity has a window and alpha ts falls outside it
PERIOD_DAYS = 5     # regime period length
# -----------------------------------------------------

a = pd.read_csv(f'{DATA}/stream_alpha.csv'); b = pd.read_csv(f'{DATA}/stream_beta.csv')
g = pd.DataFrame(json.load(open(f'{DATA}/stream_gamma.json')))
w = pd.read_csv(f'{DATA}/entity_windows.csv'); r = pd.read_csv(f'{DATA}/ref_rates.csv')
man = pd.read_csv(f'{DATA}/manifest_ids.csv')

FMTS = ['%Y-%m-%d %H:%M:%S','%Y/%m/%d %H:%M:%S','%d/%m/%Y %H:%M:%S','%Y-%m-%d %H:%M','%d/%m/%Y %H:%M','%Y/%m/%d %H:%M']
def pts(s):
    s = s.astype(str).str.strip(); out = pd.Series(pd.NaT, index=s.index)
    for f in FMTS: out = out.fillna(pd.to_datetime(s, format=f, errors='coerce'))
    return out
def pv(s):
    s = s.astype(str).str.replace(r'^\s*(Rs\.|USD|EUR|INR)\s*', '', regex=True)
    return pd.to_numeric(s.str.replace(r'[^0-9.\-]', '', regex=True), errors='coerce')

a['ent'] = a.entity_key.str.strip().str.upper(); a['ts'] = pts(a.ts_x); a['v'] = pv(a.val_x); a['batch_key'] = a.batch_key.str.strip()
b['ent'] = b.entity_key.str.strip().str.upper(); b['ts'] = pts(b.ts_y); b['v'] = pv(b.val_y)
b['bk'] = b.join_hint.str.split('|').str[0]
g['ts'] = pts(g.ts_z); g['gk'] = g.join_hint.str.split('|').str[0]

r['t_start'] = pd.to_datetime(r.t_start); r['t_end'] = pd.to_datetime(r.t_end)
def to_inr(df, ccy):
    m = np.full(len(df), np.nan)
    for _, x in r.iterrows():
        k = (df[ccy].values == x.ccy) & (df.ts >= x.t_start).values & (df.ts <= x.t_end).values
        m[k] = x.mult
    return df.v * m
a['vi'] = to_inr(a, 'ccy_x'); b['vi'] = to_inr(b, 'ccy_y')
print('unparsed ts:', a.ts.isna().sum(), b.ts.isna().sum(), g.ts.isna().sum(), '| unparsed values:', a.vi.isna().sum(), b.vi.isna().sum())

# beta: same batch + entity, nearest in time (secondary streams have no record_id)
m = a.merge(b[['bk','ent','ts','vi','join_hint']].rename(columns={'ts':'ts_b','vi':'vi_b'}),
            left_on=['batch_key','ent'], right_on=['bk','ent'], how='left')
m['dts'] = (m.ts_b - m.ts).dt.total_seconds() / 60
m = m.assign(_k=m.dts.abs()).sort_values('_k').drop_duplicates('record_id').drop(columns='_k')

# gamma: same batch, first event 0..600 min after beta settlement
x = m[['record_id','batch_key','ts_b']].merge(g[['gk','ts','node_id']].rename(columns={'ts':'ts_g'}), left_on='batch_key', right_on='gk')
x['dtg'] = (x.ts_g - x.ts_b).dt.total_seconds() / 60
x = x[(x.dtg >= -1) & (x.dtg <= 601)].sort_values('dtg').drop_duplicates('record_id')
m = m.merge(x[['record_id','ts_g','node_id','dtg']], on='record_id', how='left')

# entity windows
w['w_from'] = pd.to_datetime(w.w_from); w['w_to'] = pd.to_datetime(w.w_to)
m = m.merge(w.rename(columns={'entity_key':'ent'}), on='ent', how='left')
m['has_win'] = m.tier_tag.notna()
m['in_win'] = (m.ts >= m.w_from) & (m.ts <= m.w_to)

m['rd'] = (m.vi_b - m.vi) / m.vi
print('beta linked:', m.ts_b.notna().mean(), '| gamma linked:', m.node_id.notna().mean())


# settlement regime: median drift per node x period -> residual
m['period'] = ((m.ts - pd.Timestamp('2025-08-01')).dt.days // PERIOD_DAYS).clip(lower=0)
m['regime'] = m.groupby(['node_id','period']).rd.transform('median')
m['regime'] = m.regime.fillna(m.groupby('period').rd.transform('median')).fillna(m.rd.median())
m['res'] = (m.rd - m.regime).abs() if USE_REGIME else m.rd.abs()


def triage(df, tol0=TOL0, tol1=TOL1):
    s = np.where(df.res <= tol0, 0, np.where(df.res <= tol1, 1, 2))
    s = s + (df.dts > LAG_BETA_Q).astype(int).values
    if OUT_WIN_BUMP: s = s + (df.has_win & ~df.in_win).astype(int).values
    orphan = df.ts_b.isna() | df.vi.isna() | df.vi_b.isna() | df.node_id.isna()
    s = np.where(orphan, 2, s)
    return np.clip(s, 0, 2).astype(int)
m['triage_status'] = triage(m)
print(m.triage_status.value_counts(normalize=True).sort_index())

sub = man.merge(m[['record_id','triage_status']], on='record_id', how='left')
sub['triage_status'] = sub.triage_status.fillna(2).astype(int)
assert len(sub) == 18000 and sub.record_id.equals(man.record_id) and sub.triage_status.isin([0,1,2]).all()
sub.to_csv(OUT, index=False)
print('saved', OUT, sub.shape)