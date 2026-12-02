# Exemples du contrat Data (v0.3.1)

Réponses d'exemple de `ia/openapi.yaml`, extraites telles quelles : `POST /sillage/analyses` (200, 400, 404, 422, 503), `GET /sillage/tendances` (`catalogue.json`) `GET /sillage/tendances/{slug}` (`fiche-*.json`), `/courbe` (`courbe-*.json`), `/prevision` (`prevision-*.json`) et `GET /sillage/health` (`sante.json`). Elles servent aux tests (`src/analyses/contrat-sillage.spec.ts`, `analyse-sillage.spec.ts`, `test/service-data.e2e-spec.ts`) et au seed, qui en fait la première copie du catalogue (ADR 0017).

À régénérer quand la Data change le contrat, depuis la racine du dépôt (Python 3 et PyYAML) :

```bash
python3 -c "
import yaml, json
d = yaml.safe_load(open('ia/openapi.yaml'))
r = d['paths']['/sillage/analyses']['post']['responses']
out = 'api/test/fixtures/contrat-v0.3/'
for k, v in r['200']['content']['application/json']['examples'].items():
    json.dump(v['value'], open(out + f'analyse-{k}.json', 'w'), ensure_ascii=False, indent=2)
for code in ('400', '404', '422', '503'):
    json.dump(r[code]['content']['application/json']['example'], open(out + f'erreur-{code}.json', 'w'), ensure_ascii=False, indent=2)
t = d['paths']['/sillage/tendances']['get']['responses']['200']['content']['application/json']
json.dump(t['example'], open(out + 'catalogue.json', 'w'), ensure_ascii=False, indent=2)
f = d['paths']['/sillage/tendances/{slug}']['get']['responses']['200']['content']['application/json']
for k, v in f['examples'].items():
    json.dump(v['value'], open(out + f'fiche-{k}.json', 'w'), ensure_ascii=False, indent=2)
for chemin, prefixe in (('/sillage/tendances/{slug}/courbe', 'courbe'), ('/sillage/tendances/{slug}/prevision', 'prevision')):
    for k, v in d['paths'][chemin]['get']['responses']['200']['content']['application/json']['examples'].items():
        json.dump(v['value'], open(out + f'{prefixe}-{k}.json', 'w'), ensure_ascii=False, indent=2)
h = d['paths']['/sillage/health']['get']['responses']['200']['content']['application/json']
json.dump(h['example'], open(out + 'sante.json', 'w'), ensure_ascii=False, indent=2)
"
```
