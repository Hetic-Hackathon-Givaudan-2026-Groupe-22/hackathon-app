# Exemples d'erreur du contrat Data (v0.3.2)

Les réponses d'erreur de `POST /sillage/analyses` (400, 404, 422, 503), extraites telles quelles de `ia/openapi.yaml`. Elles servent aux tests (`src/analyses/contrat-sillage.spec.ts`, `analyse-sillage.spec.ts`, `test/service-data.e2e-spec.ts`).

Les réponses réussies ne sont plus copiées ici : la Data les livre avec le contrat dans `ia/exemples/` (catalogue, santé, et analyse, fiche, courbe et prévision des 30 tendances). Les tests et le seed les lisent là (ADR 0017, ADR 0019).

À régénérer quand la Data change le contrat, depuis la racine du dépôt (Python 3 et PyYAML) :

```bash
python3 -c "
import yaml, json
d = yaml.safe_load(open('ia/openapi.yaml'))
r = d['paths']['/sillage/analyses']['post']['responses']
for code in ('400', '404', '422', '503'):
    json.dump(r[code]['content']['application/json']['example'], open(f'api/test/fixtures/contrat-v0.3/erreur-{code}.json', 'w'), ensure_ascii=False, indent=2)
"
```
