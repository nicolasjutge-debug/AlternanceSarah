# Radar alternance IBODE : scan quotidien automatique (gratuit)

Sous « Scan quotidien », un encadré de diagnostic détaille chaque source après un scan : clés saisies ou non, nombre de recherches Groq abouties, résultats bruts, offres retenues ou écartées (avec des exemples), offres du fichier, total affiché.

Un bouton rond « ↑ » apparaît en bas à droite dès que tu as descendu la page (iPhone compris, au-dessus de la barre d'accueil) : il te ramène en haut.

## La bonne alternance : lue par GitHub, pas par l'appli (v8)
L'API La bonne alternance n'accepte les appels depuis un navigateur que pour son propre site : depuis une page hébergée ailleurs, Safari répond « Load failed », quelle que soit la clé. L'appli ne l'interroge donc plus. Elle est lue par le scan GitHub (secret `IBODE_LBA_TOKEN`) : onglet Actions > « Scan offres IBODE » > « Run workflow ». Le champ « Clé API » de l'appli sert seulement à créer ce secret (« Envoyer les clés (chiffrées) »).
Les erreurs Groq affichent maintenant le modèle envoyé et le message renvoyé par Groq.

## Modèle Groq (v9)
Groq a retiré `groq/compound` et `groq/compound-mini` le 21/09/2026 (erreur 404). Comme le radar BTS, l'appli et le scan GitHub utilisent `openai/gpt-oss-20b` avec l'outil `browser_search`, et se replient sur `openai/gpt-oss-120b` si la requête est trop volumineuse (413). Un ancien nom de modèle resté dans le champ « Modèle Groq » est ignoré. Pour séparer le quota de celui du BTS, saisis `openai/gpt-oss-120b` dans ce champ.

## Clé Groq et clé La bonne alternance : directement dans l'appli (comme le radar BTS)
Dans « Scan quotidien », colle ta clé Groq (`gsk_…`) et, si tu l'as, la clé La bonne alternance, puis « Enregistrer ». Les clés restent sur l'appareil (jamais dans la synchro ni dans les fichiers de secours). Au premier lancement de la journée, l'appli interroge Groq (6 recherches web) et l'API La bonne alternance, puis fusionne le résultat avec les offres du scan GitHub. « Scanner maintenant » relance à la demande. Le champ « Modèle Groq » sert si `openai/gpt-oss-20b` est refusé ou si tu veux séparer le quota de celui du radar BTS (voir plus bas).
Le scan GitHub (secrets IBODE_GROQ_KEY / IBODE_LBA_TOKEN) devient facultatif : il ne sert que pour un scan chaque jour appli fermée.

## Deux appareils : ce qui se synchronise
Avec la synchro en ligne (même clé JSONBin + même ID de bin), les pistes, statuts, relances, offres vues ou masquées, modèles de mail **et le dernier scan** passent d'un appareil à l'autre. Au démarrage, l'appli synchronise d'abord, puis ne relance un scan que si le dernier a plus de 24 h : tu ne consommes pas deux fois ton quota Groq. Un « Scanner maintenant » synchronise d'abord, puis scanne ; deux scans faits en même temps sur deux appareils sont fusionnés à la synchro suivante. Un nouveau scan ajoute ses trouvailles à celles des précédents (même faites sur un autre appareil) : une offre n'est retirée qu'au bout de 21 jours, ou si le scan GitHub ne la contient plus. Les clés (Groq, La bonne alternance, JSONBin) se saisissent une fois par appareil et ne sont jamais envoyées dans le bin.

## Relances en copie cachée
Onglet « Suivi candidatures » > « Préparer » : une fenêtre affiche les destinataires en Cci, l'objet et le message déjà remplis (modèle de relance modifiable dans « Modèle de mail »). Boutons : ouvrir dans la messagerie, Gmail, Outlook, copier les adresses ou le message, puis « Marquer comme envoyé ».


Le scan ne tourne pas dans ton navigateur : c'est GitHub qui le lance chaque jour, puis range le résultat dans `offres.json` **et dans `index.html`** (une copie des offres est intégrée à la page). L'appli lit `offres.json` à l'ouverture et, s'il est introuvable (page ouverte en local, hors ligne), utilise la copie intégrée. La clé Groq n'est jamais conservée par la page : elle sert seulement à créer le secret GitHub (voir « Envoyer les clés vers GitHub »). Le champ « Clé API » de « Scan quotidien » (La bonne alternance, facultatif) reste sur l'appareil et n'est jamais synchronisé.

## Mise en place (une seule fois)
1. Crée un compte GitHub, puis un **nouveau dépôt public dédié à ce radar** (ex. `radar-ibode`), distinct de celui du radar BTS.
2. Envoie tous les fichiers de cette archive à la racine du dépôt, **y compris les dossiers `.github` et `scripts`** (sur github.com : « Add file » > « Upload files »; si le dossier caché `.github` n'est pas pris, crée le fichier `.github/workflows/scan.yml` à la main en copiant son contenu).
3. Pour publier l'appli : Settings > Pages > « Deploy from a branch » > `main` / `(root)`. L'adresse est de la forme `https://TON-COMPTE.github.io/radar-ibode/`.
4. **Crée une nouvelle clé dédiée à ce radar** (ne réutilise pas celle du radar BTS) :
   - Sur console.groq.com > API Keys > « Create API Key », nom `radar-ibode`. Copie-la une seule fois.
   - Dans le dépôt : Settings > Secrets and variables > Actions > « New repository secret », nom **`IBODE_GROQ_KEY`**, valeur = la clé.
   - Facultatif, en plus : jeton gratuit de l'API La bonne alternance (api.apprentissage.beta.gouv.fr), secret **`IBODE_LBA_TOKEN`**.
   - Une seule des deux clés suffit. Ne colle jamais une clé dans une conversation. Plus simple : crée les secrets depuis l'appli (section ci-dessous).
   - Variable facultative `GROQ_MODEL` (onglet « Variables ») : nom du modèle Groq avec recherche web, si le modèle par défaut (`openai/gpt-oss-20b`) est refusé.
5. Onglet Actions > « Scan offres IBODE » > « Run workflow » pour tester tout de suite. Ensuite le scan se relance seul chaque jour.

## Quotas Groq : ne pas gêner le radar BTS
- Groq applique ses limites **à l'organisation (au compte), pas à chaque clé**, et séparément **pour chaque modèle**. Deux clés d'un même compte partagent donc les mêmes quotas pour un même modèle. Un dépassement renvoie l'erreur **429** (une erreur 403 signale plutôt un accès refusé).
- Pour que le radar IBODE et le radar BTS ne se gênent pas, choisis l'une de ces options :
  1. **Un autre modèle** : définis la variable `GROQ_MODEL` du dépôt IBODE sur un modèle avec recherche web différent de celui du BTS (ex. `openai/gpt-oss-120b`, si ton compte le propose). Les limites sont indépendantes d'un modèle à l'autre.
  2. **Un autre compte Groq** (autre adresse e-mail) pour des quotas totalement séparés.
  3. **Moins de requêtes** : variable `SCAN_QUERIES` (ex. `3` au lieu de 6).
  4. **Un autre horaire** : ce scan est réglé vers 4 h 40 / 5 h 40 ; vérifie que celui du BTS tombe à une autre heure (ligne `cron` de `scan.yml`).
- Si le quota est atteint, le script attend et réessaie 4 fois, puis s'arrête, **garde l'ancien `offres.json`** et affiche l'erreur dans l'appli. Le prochain scan reprend le lendemain.

## À savoir
- Les entrées marquées `"pinned": true` dans `offres.json` (CFA, écoles, offres saisies par Claude) sont conservées à chaque scan.
- Si toutes les sources échouent, l'ancien fichier est gardé et l'erreur s'affiche dans l'appli.
- GitHub peut désactiver les workflows planifiés d'un dépôt resté inactif longtemps : si le scan s'arrête, réactive-le dans l'onglet Actions.
- Tes pistes et statuts restent dans ton navigateur ; seul `offres.json` (offres publiques) est dans le dépôt.

## Envoyer les clés vers GitHub depuis l'appli
Le scan quotidien s'exécute sur GitHub : il lit les **secrets** du dépôt, pas les champs de l'appli. Sans secret, rien ne se met à jour. L'encadré « 🔑 Envoyer mes clés vers GitHub » (section Scan quotidien) les crée pour toi : la clé est chiffrée dans le navigateur avant l'envoi (jamais en clair, jamais dans un fichier du dépôt public).
1. Sur github.com > Settings > Developer settings > Personal access tokens > Fine-grained tokens > « Generate new token » : Repository access = « Only select repositories » (ton dépôt radar) ; Repository permissions : **Secrets** = Read and write, **Actions** = Read and write ; expiration courte (30 jours).
2. Dans l'appli : le dépôt est prérempli d'après l'adresse de la page (sinon saisis compte/nom), colle le jeton, colle la clé Groq (gsk_…). Laisse cochée « envoyer aussi la Clé API La bonne alternance » si tu l'as saisie plus haut.
3. « Envoyer les clés (chiffrées) » crée ou remplace `IBODE_GROQ_KEY` et `IBODE_LBA_TOKEN`. Puis « Lancer le scan maintenant » (3 à 5 min), et rouvre l'appli.
Sans jeton : les trois liens « Sans jeton » de l'encadré ouvrent directement la page de création de clé Groq, la page « nouveau secret » de ton dépôt (nom `IBODE_GROQ_KEY`, valeur = la clé) et le lancement du scan.
4. Le jeton et la clé Groq ne sont pas conservés (clé Groq vidée après l'envoi, jeton vidé au rechargement de la page). Tu peux révoquer le jeton ensuite.

## Synchro en ligne entre appareils (JSONBin)
1. Sur jsonbin.io (compte gratuit) > API Keys : copie la **Master Key**. N'utilise **pas** le bin du radar BTS : le radar IBODE crée le sien.
2. Premier appareil : dans « ☁ Synchro en ligne », colle la clé, laisse l'ID vide, « Synchroniser ». Un bin privé est créé et son **ID** s'affiche.
3. Autre appareil : colle la même clé et cet ID, « Synchroniser ».
4. Ensuite la synchro est automatique : à l'ouverture, au retour sur l'appli et 4 s après chaque modification. Pistes, statuts, dates d'envoi, relances, suppressions, modèle de mail et « max / mail » sont fusionnés : la version la plus récente de chaque piste gagne, rien n'est écrasé. Les clés ne figurent jamais dans les données synchronisées.
5. Limite du palier gratuit JSONBin : 100 ko par bin (largement suffisant pour les pistes).
- Les boutons « Secours : exporter / importer un fichier » restent disponibles en dépannage.
