<p align="center">
  <img src="assets/banner.png" alt="LibreCV — Créateur de CV gratuit" width="900">
</p>

# ✦ LibreCV — Créateur de CV 100 % local

Créez, personnalisez et exportez un CV soigné en quelques minutes — **sans compte, sans serveur, sans envoi de données**. Tout se passe dans votre navigateur.

[![license](https://img.shields.io/badge/license-MIT-blue)](./LICENSE) [![status](https://img.shields.io/badge/privé-100%25%20local-brightgreen)]()

## Fonctionnalités

- **13 modèles**, dont de vraies mises en page différentes : **Latéral** (colonne latérale), **Bandeau** (en-tête plein), **Cascade** (flux 2 colonnes) + couleur d'accent, police, taille et espacement réglables
- **Édition en direct** : double-cliquez sur n'importe quel texte du CV
- **Multi-CV** : créez, renommez, dupliquez et basculez entre plusieurs CV (« Mes CVs »)
- **Undo / redo** (Ctrl+Z / Ctrl+Maj+Z) sur toutes les actions structurelles
- **Réorganisation des sections** par glisser-déposer (poignée ⠿) ou boutons ↑ ↓ (tactile & clavier)
- **Compteur de pages** en direct — alerte si votre CV dépasse une page
- **Conseils ATS** : checklist live (1 page, profil, coordonnées, colonnes, dates)
- **Photo de profil** : ajout (redimensionnée automatiquement) et retrait
- **Export** :
  - **PDF (fichier)** — généré dans le navigateur (jsPDF), multi-pages A4
  - **Word (.doc)** — document compatible Word / LibreOffice / Google Docs
  - **Imprimer / PDF** — via la boîte d'impression
  - **PNG** — une image par page A4
  - **JSON** — sauvegarde portable de votre CV
- **Import JSON** avec validation et assainissement (compatible avec l'ancien format v2)
- **FR / EN**, mode sombre, interface mobile
- **PWA** : installable et utilisable hors connexion (service worker)

## Démarrage

Aucune dépendance, aucun build. Deux options :

```bash
# Option 1 : ouvrir directement
open index.html        # macOS
xdg-open index.html    # Linux

# Option 2 : serveur local (recommandé pour la PWA)
npx serve .            # ou : python3 -m http.server 8080
```

> L'export PDF/et le service worker fonctionnent sur `http(s)` (un simple `file://` suffit pour tout le reste).

## Déployer sur GitHub Pages

1. Repository → **Settings → Pages → Branch : `main`, folder : `/ (root)`**
2. Votre CV builder est en ligne sur `https://<votre-compte>.github.io/<repo>` — partageable et installable (PWA).

## Données & vie privée

- Vos CVs sont stockés **uniquement dans le `localStorage` de votre navigateur** (clé `librecv-cvs-v3`), sous forme de JSON structuré.
- La photo est redimensionnée (max 512 px, JPEG) pour rester légère.
- Aucune requête réseau n'est émise par l'application ; les bibliothèques (html2canvas, jsPDF) sont hébergées localement dans le dépôt.
- **Réinitialiser** télécharge d'abord un backup JSON. L'export **JSON** permet de sauvegarder ou transférer un CV.

## Raccourcis

| Raccourci | Action |
|---|---|
| `Ctrl+Z` | Annuler (action structurelle) |
| `Ctrl+Maj+Z` / `Ctrl+Y` | Rétablir |
| `Ctrl+E` | Ouvrir l'export |
| `Échap` | Fermer la fenêtre ouverte |
| Double-clic sur un texte | Modifier |

## Structure

```
index.html            Application complète (CSS + JS, aucun build)
html2canvas.min.js    Capture PNG (v1.4.1, MIT)
jspdf.umd.min.js      Génération PDF (v2.5.1, MIT)
sw.js                 Service worker (mode hors-ligne)
manifest.webmanifest  Manifest PWA
icons/                Icônes PWA (192 / 512)
assets/               Bannière README (SVG + PNG)
tools/gen_icons.py    Script de génération des icônes
```

## Licence

[MIT](./LICENSE) — libre d'utiliser, modifier et partager.

Idées de v2 (contributions bienvenues) : variantes de mise en page (colonne latérale), templates d'images de fonds, export Word, i18n du contenu d'exemple.
