import http.cookiejar, urllib.request, urllib.error, json, os
BASE_URL=os.environ.get('BASE_URL','http://localhost:3000').rstrip('/')
def client():
    session=urllib.request.build_opener(urllib.request.ProxyHandler({}),urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    def send(path,method='GET',body=None,status=200):
        req=urllib.request.Request(BASE_URL+'/api/'+path,method=method,data=json.dumps(body).encode() if body else None,headers={'Content-Type':'application/json'})
        try: resp=session.open(req)
        except urllib.error.HTTPError as exc: resp=exc
        assert resp.status==status,(path,resp.status,resp.read())
        return json.load(resp)
    return send
a,b=client(),client()
assert len(a('products'))==1066 and len(a('products?q=campus'))>=4
assert a('products/0')['prices'][1]==1046
assert a('state')==b('state')
a('state','PUT',dict(cart={'0-33':1},version=0,saved=[]),422)
a('state','PUT',dict(cart={'0-7':0},version=0,saved=[]),422)
a('state','PUT',dict(cart={'0-7':2},version=0,saved=[1]))
assert b('state')['cart']=={} and not b('state')['saved']
a('orders','POST',dict(version=0),409)
assert a('orders','POST',dict(version=1))['total']==2092
assert len(a('orders'))==1 and b('orders')==[]
assert a('state')['cart']=={} and a('state')['saved']==[1]
a('orders','POST',dict(version=2),422)
print('PASS catalog, session isolation, cart validation, version conflicts, totals, order history')
