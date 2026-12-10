# Radar alternance IBODE : scan quotidien automatique (gratuit)

Le scan ne tourne pas dans ton navigateur : c'est GitHub qui le lance chaque jour, puis range le résultat dans `offres.json` **et dans `index.html`** (une copie des offres est intégrée à la page). L'appli lit `offres.json` à l'ouverture et, s'il est introuvable (page ouverte en local, hors ligne), utilise la copie intégrée. La clé Groq ne se colle jamais dans la page (elle reste dans les secrets GitHub). Seul le jeton facultatif La bonne alternance peut être saisi dans le champ « Clé API » de « Scan quotidien » (stocké sur l'appareil, jamais synchronisé).

## Mise en place (une seule fois)
1. Crée un compte GitHub, puis un **nouveau dépôt public dédié à ce radar** (ex. `radar-ibode`), distinct de celui du radar BTS.
2. Envoie tous les fichiers de cette archive à la racine du dépôt, **y compris les dossiers `.github` et `scripts`** (sur github.com : « Add file » > « Upload files »; si le dossier caché `.github` n'est pas pris, crée le fichier `.github/workflows/scan.yml` à la main en copiant son contenu).
3. Pour publier l'appli : Settings > Pages > « Deploy from a branch » > `main` / `(root)`. L'adresse est de la forme `https://TON-COMPTE.github.io/radar-ibode/`.
4. **Crée une nouvelle clé dédiée à ce radar** (ne réutilise pas celle du radar BTS) :
   - Sur console.groq.com > API Keys > « Create API Key », nom `radar-ibode`. Copie-la une seule fois.
   - Dans le dépôt : Settings > Secrets and variables > Actions > « New repository secret », nom **`IBODE_GROQ_KEY`**, valeur = la clé.
   - Facultatif, en plus : jeton gratuit de l'API La bonne alternance (api.apprentissage.beta.gouv.fr), secret **`IBODE_LBA_TOKEN`**.
   - Une seule des deux clés suffit. Ne colle jamais la clé Groq dans l'appli ni dans une conversation.
   - Variable facultative `GROQ_MODEL` (onglet « Variables ») : nom du modèle Groq avec recherche web, si le modèle par défaut (`groq/compound`) est refusé.
5. Onglet Actions > « Scan offres IBODE » > « Run workflow » pour tester tout de suite. Ensuite le scan se relance seul chaque jour.

## Quotas Groq : ne pas gêner le radar BTS
- Groq applique ses limites **à l'organisation (au compte), pas à chaque clé**, et séparément **pour chaque modèle**. Deux clés d'un même compte partagent donc les mêmes quotas pour un même modèle. Un dépassement renvoie l'erreur **429** (une erreur 403 signale plutôt un accès refusé).
- Pour que le radar IBODE et le radar BTS ne se gênent pas, choisis l'une de ces options :
  1. **Un autre modèle** : définis la variable `GROQ_MODEL` du dépôt IBODE sur un modèle avec recherche web différent de celui du BTS (ex. `groq/compound-mini`, si ton compte le propose). Les limites sont indépendantes d'un modèle à l'autre.
  2. **Un autre compte Groq** (autre adresse e-mail) pour des quotas totalement séparés.
  3. **Moins de requêtes** : variable `SCAN_QUERIES` (ex. `3` au lieu de 6).
  4. **Un autre horaire** : ce scan est réglé vers 4 h 40 / 5 h 40 ; vérifie que celui du BTS tombe à une autre heure (ligne `cron` de `scan.yml`).
- Si le quota est atteint, le script attend et réessaie 4 fois, puis s'arrête, **garde l'ancien `offres.json`** et affiche l'erreur dans l'appli. Le prochain scan reprend le lendemain.

## À savoir
- Les entrées marquées `"pinned": true` dans `offres.json` (CFA, écoles, offres saisies par Claude) sont conservées à chaque scan.
- Si toutes les sources échouent, l'ancien fichier est gardé et l'erreur s'affiche dans l'appli.
- GitHub peut désactiver les workflows planifiés d'un dépôt resté inactif longtemps : si le scan s'arrête, réactive-le dans l'onglet Actions.
- Tes pistes et statuts restent dans ton navigateur ; seul `offres.json` (offres publiques) est dans le dépôt.

## Synchro en ligne entre appareils (JSONBin)
1. Sur jsonbin.io (compte gratuit) > API Keys : copie la **Master Key**. N'utilise **pas** le bin du radar BTS : le radar IBODE crée le sien.
2. Premier appareil : dans « ☁ Synchro en ligne », colle la clé, laisse l'ID vide, « Synchroniser ». Un bin privé est créé et son **ID** s'affiche.
3. Autre appareil : colle la même clé et cet ID, « Synchroniser ».
4. Ensuite la synchro est automatique : à l'ouverture, au retour sur l'appli et 4 s après chaque modification. Pistes, statuts, dates d'envoi, relances, suppressions, modèle de mail et « max / mail » sont fusionnés : la version la plus récente de chaque piste gagne, rien n'est écrasé. Les clés ne figurent jamais dans les données synchronisées.
5. Limite du palier gratuit JSONBin : 100 ko par bin (largement suffisant pour les pistes).
- Les boutons « Secours : exporter / importer un fichier » restent disponibles en dépannage.
