"""Compare the checked-in application with REA's static route inventory."""
from pathlib import Path
import json, hashlib
root=Path(__file__).resolve().parent
read=lambda name:json.loads((root/name).read_text())
analysis=read('analysis.json')['normalized_result']
inventory=analysis['route_inventory']
assert inventory['sources'][0]['sha256']==hashlib.sha256((root/'app.js').read_bytes()).hexdigest()
expected={r['path'] for r in read('routes.json')}
found={r['path'] for r in inventory['routes']}
assert expected==found,expected^found
print('PASS',len(found),'page paths match the REA report and the source digest matches app.js')
web=read('web-bundle.json')['normalized_result']
assert {r['path'] for r in web['route_inventory']['routes']}==expected
assert web['observations']['chunks']['nodes'][0]['artifact_sha256']==inventory['sources'][0]['sha256']
assert {e['value'] for e in web['observations']['endpoints']}=={'/api/products','/api/orders','/api/state'}
print('PASS served script, endpoint references and page path inventory agree with local source')
