"""Standalone competition storefront. Requires Python 3.10+."""
import json, secrets, sqlite3, os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from http.cookies import SimpleCookie
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
from contextlib import closing

ROOT = Path(__file__).resolve().parent
PAGES = {r['path'] for r in json.loads((ROOT / 'routes.json').read_text())}
PRODUCTS = json.loads((ROOT / 'catalog.json').read_text())
DB = os.getenv('STORE_DB', str(ROOT / 'store.sqlite3'))
with closing(sqlite3.connect(DB)) as db:
    db.executescript("""
    CREATE TABLE IF NOT EXISTS state(sid TEXT PRIMARY KEY, cart TEXT, saved TEXT, version INTEGER);
    CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, sid TEXT, cart TEXT, total INTEGER, created TEXT DEFAULT CURRENT_TIMESTAMP);
    """)

def valid(cart, saved):
    if not isinstance(cart,dict) or not isinstance(saved,list):
        return False
    if any(type(i)!=int or i not in range(len(PRODUCTS)) for i in saved) or len(set(saved))!=len(saved):
        return False
    allowed = {f"{i}-{s}" for i,p in enumerate(PRODUCTS) for s in p['sizes']}
    return all(k in allowed and type(n)==int and 1<=n<=99 for k,n in cart.items())

class Store(BaseHTTPRequestHandler):
    def reply(self,status,value,kind='application/json'):
        body = value if isinstance(value,bytes) else json.dumps(value).encode()
        self.send_response(status)
        self.send_header('Content-Type',kind)
        self.send_header('Content-Length',str(len(body)))
        self.send_header('Cache-Control','no-store')
        if getattr(self,'cookie',None):
            self.send_header('Set-Cookie',f'demo_sid={self.cookie}; HttpOnly; Path=/; SameSite=Lax; Max-Age=604800')
        self.end_headers()
        self.wfile.write(body)

    def handle_request(self):
        path=urlsplit(self.path).path
        method=self.command
        if method=='GET':
            if path in PAGES: path='/'
            if path.startswith('/assets/') and path[8:].isalnum():
                asset=ROOT / 'assets' / path[8:]
                if asset.is_file():
                    raw=asset.read_bytes()
                    mime='image/svg+xml' if asset.name=='whitebrand' else 'image/png' if raw.startswith(b'\x89PNG') else 'image/webp' if raw.startswith(b'RIFF') else 'image/jpeg'
                    return self.reply(200,raw,mime)
            if path=='/api/categories':
                return self.reply(200,{d: sorted(set(p['category'] for p in PRODUCTS if p['dept']==d)) for d in dict.fromkeys(p['dept'] for p in PRODUCTS)})
            if path in ('/','/index.html','/competition.zip','/analysis.json','/app.js'):
                name='index.html' if path=='/' else path[1:]
                if name=='competition.zip' and not (ROOT/name).exists():
                    from package_demo import build
                    build()
                kind={'html':'text/html; charset=utf-8','zip':'application/zip','js':'text/javascript; charset=utf-8','json':'application/json'}[name.split('.')[-1]]
                return self.reply(200,(ROOT/name).read_bytes(),kind)
            if path=='/api/products':
                q=parse_qs(urlsplit(self.path).query).get('q',[''])[0].lower()
                return self.reply(200,[p for p in PRODUCTS if q in (p['name']+' '+p['category']+' '+p['dept']).lower()])
            if path.startswith('/api/products/'):
                idx=path.split('/')[-1]
                if idx.isdecimal() and len(idx)<5 and int(idx)<len(PRODUCTS):
                    return self.reply(200,PRODUCTS[int(idx)])
        if (method,path) not in [('GET','/api/state'),('PUT','/api/state'),('GET','/api/orders'),('POST','/api/orders')]:
            return self.reply(404,{'error':'Unknown route'})
        body={}
        if method!='GET':
            try:
                size=int(self.headers.get('Content-Length',0))
                if not 0<size<=16384 or self.headers.get_content_type()!='application/json':
                    raise ValueError
                body=json.loads(self.rfile.read(size))
                if not isinstance(body,dict): raise ValueError
            except (ValueError,RecursionError):
                return self.reply(400,{'error':'Invalid JSON request'})
        token=SimpleCookie(self.headers.get('Cookie','')).get('demo_sid')
        sid=token.value if token else ''
        with closing(sqlite3.connect(DB)) as db, db:
            db.execute('BEGIN IMMEDIATE')
            row=db.execute('SELECT cart,saved,version FROM state WHERE sid=?',(sid,)).fetchone()
            # A guest save can outlive its server-side session (free-tier restart or another
            # serverless instance). The browser still holds the whole cart, so start a fresh
            # guest session and accept the validated snapshot. Orders still need the session.
            fresh=not row and method=='PUT'
            if not row:
                if method=='POST': return self.reply(409,{'error':'Session expired. Reload the page.'})
                self.cookie=sid=secrets.token_urlsafe(24)
                row=('{}','[]',0)
                db.execute('INSERT INTO state VALUES(?,?,?,?)',(sid,*row))
            cart,saved,v=json.loads(row[0]),json.loads(row[1]),row[2]
            if method=='GET' and path=='/api/orders':
                rows=db.execute('SELECT id,cart,total,created FROM orders WHERE sid=? ORDER BY id DESC',(sid,))
                return self.reply(200,[dict(id=i,cart=json.loads(c),total=t,created=d) for i,c,t,d in rows])
            result={}
            if method!='GET':
                if not fresh and body.get('version')!=v:
                    return self.reply(409,{'error':'Your cart changed. Reload to refresh.'})
                if method=='PUT':
                    cart,saved=body.get('cart'),body.get('saved')
                    if not valid(cart,saved): return self.reply(422,{'error':'Invalid product, size or quantity'})
                else:
                    direct=body.get('direct')
                    if direct is not None and not isinstance(direct,str): return self.reply(422,{'error':'Invalid selection'})
                    purchase={direct:1} if direct is not None else cart
                    if not valid(purchase,[]): return self.reply(422,{'error':'Invalid selection'})
                    if not purchase: return self.reply(422,{'error':'Empty cart'})
                    total=sum(PRODUCTS[int(k.split('-')[0])]['prices'][1]*n for k,n in purchase.items())
                    order=db.execute('INSERT INTO orders(sid,cart,total) VALUES(?,?,?)',(sid,json.dumps(purchase),total))
                    result.update(id=order.lastrowid,total=total)
                    if direct is None: cart={}
                v+=1
                db.execute('UPDATE state SET cart=?,saved=?,version=? WHERE sid=?',(json.dumps(cart),json.dumps(saved),v,sid))
            db.commit()
            self.reply(200,dict(result,cart=cart,saved=saved,version=v))
    do_GET=do_PUT=do_POST=handle_request

if __name__=='__main__':
    ThreadingHTTPServer(('0.0.0.0',int(os.getenv('PORT','3000'))),Store).serve_forever()
