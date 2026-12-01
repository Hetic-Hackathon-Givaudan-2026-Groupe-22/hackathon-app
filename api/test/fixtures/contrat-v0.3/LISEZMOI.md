# Exemples du contrat Data v0.3.0

Réponses d'exemple de `ia/openapi.yaml` (`POST /sillage/analyses` : 200, 400, 404, 422, 503), extraites telles quelles. Elles servent aux tests de `src/analyses/contrat-sillage.spec.ts`, `analyse-sillage.spec.ts` et `test/service-data.e2e-spec.ts`.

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
"
```
