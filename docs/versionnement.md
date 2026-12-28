# Versionnement

Une seule version pour tout le dépôt (admin, site, backend, types de l'API), au format
[SemVer](https://semver.org/lang/fr/). [release-please](https://github.com/googleapis/release-please)
la calcule à partir des messages de commit.

## Messages de commit

| Commit | Effet avant 1.0.0 | Effet à partir de 1.0.0 |
|---|---|---|
| `fix: …` | 0.9.0 → 0.9.1 | 1.0.0 → 1.0.1 |
| `feat: …` | 0.9.0 → 0.10.0 | 1.0.0 → 1.1.0 |
| `feat!: …` ou `BREAKING CHANGE:` | 0.9.0 → 0.10.0 | 1.0.0 → 2.0.0 |

`docs`, `test`, `ci`, `chore` et `refactor` n'apparaissent pas dans le journal.
Fusionner les PR avec un commit de fusion : un « squash » ne garderait que son titre.

## Livrer une version

1. Ouvrir une PR `develop` → `main`, et la fusionner.
2. release-please ouvre (ou met à jour) la PR « chore(main): release x.y.z », avec `CHANGELOG.md`
   et les numéros des `package.json`.
3. La relire et la fusionner : le tag `vx.y.z` et la release GitHub sont créés.
4. Reporter `main` dans `develop` (PR `main` → `develop`), sinon le numéro et le journal
   manqueront sur `develop`.

La CI ne se lance pas sur la PR de version, ouverte avec le jeton par défaut de GitHub.
Elle ne modifie que le journal et les numéros de version.

## Réglage à faire une fois

GitHub → Settings → Actions → General → cocher
**Allow GitHub Actions to create and approve pull requests**.

## Passer à 1.0.0, le jour du lancement

Ajouter un commit dont le corps contient `Release-As: 1.0.0` :

```sh
git commit --allow-empty -m "chore: lancement public" -m "Release-As: 1.0.0"
```
