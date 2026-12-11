# Radar alternance IBODE : scan quotidien automatique (gratuit)

## Nouveautés v14 : synchro PC / iPhone vérifiée et complétée
Fichiers modifiés : `index.html`, `sw.js`, `LISEZ-MOI.md` (ne remplace pas `offres.json`, que le scan met à jour chaque jour).
- **Textes corrigés** : l'encadré « Où sont enregistrées mes données ? », le pied de page et ce fichier disaient à tort que les données ne sont pas partagées entre téléphone et ordinateur. La synchro en ligne (JSONBin) existait déjà pour les pistes, statuts, relances, modèles de mail et le dernier scan. Un indicateur « ☁ Synchro active / non configurée » sous le titre montre l'état réel sur chaque appareil (touche-le pour ouvrir le panneau de synchro).
- **Résultats de l'onglet « Emploi 3ᵉ année »** : ils restaient sur l'appareil, ils sont maintenant synchronisés (et emportés par le fichier de secours).
- **« Annuler »** : la synchro suivante défaisait l'annulation (suppression, modification, ajout). Corrigé, sans défaire ce qui vient de l'autre appareil.
- **Modification faite pendant une synchro** : elle n'était envoyée qu'à la modification suivante. Elle part maintenant quelques secondes après.
- **Écritures inutiles** : chaque synchro réécrivait le bin même sans changement (deux appareils identiques mais classés dans un ordre différent). Corrigé : on économise les requêtes du palier gratuit.
- **Erreur 413** : la limite de 100 ko de JSONBin était comptée en caractères et non en octets (les accents comptent double). Corrigé, avec compression automatique (gzip) au-delà de 90 ko.
- **Sécurité** : si l'ID saisi est celui d'un autre radar (BTS par exemple), l'appli refuse d'écrire et le dit : rien n'est écrasé.
- **Messages d'erreur** explicites : clé JSONBin refusée, bin introuvable, appareil trop ancien pour décompresser.
- Compatible avec la v13 : un appareil resté en v13 et un appareil en v14 peuvent se synchroniser sans perte (la v13 ne voit simplement pas les résultats « Emploi 3ᵉ année »).

Sous « Scan quotidien », un encadré de diagnostic détaille chaque source après un scan : clés saisies ou non, nombre de recherches Groq abouties, résultats bruts, offres retenues ou écartées (avec des exemples), offres du fichier, total affiché.

Un bouton rond « ↑ » apparaît en bas à droite dès que tu as descendu la page (iPhone compris, au-dessus de la barre d'accueil) : il te ramène en haut.

## La bonne alternance : lue par GitHub, pas par l'appli (v8)
L'API La bonne alternance n'accepte les appels depuis un navigateur que pour son propre site : depuis une page hébergée ailleurs, Safari répond « Load failed », quelle que soit la clé. L'appli ne l'interroge donc plus. Elle est lue par le scan GitHub (secret `IBODE_LBA_TOKEN`) : onglet Actions > « Scan offres IBODE » > « Run workflow ». L'appli n'a plus de champ pour cette clé : le secret `IBODE_LBA_TOKEN` se crée à la main sur GitHub (facultatif).
Les erreurs Groq affichent maintenant le modèle envoyé et le message renvoyé par Groq.

## Modèle Groq (v9)
Groq a retiré `groq/compound` et `groq/compound-mini` le 21/09/2026 (erreur 404). Comme le radar BTS, l'appli et le scan GitHub utilisent `openai/gpt-oss-20b` avec l'outil `browser_search`, et se replient sur `openai/gpt-oss-120b` si la requête est trop volumineuse (413). L'appli n'a plus de champ pour le modèle : il est fixe (le scan GitHub garde sa variable facultative `GROQ_MODEL`).

## Clé Groq : directement dans l'appli (comme le radar BTS)
Dans « Scan quotidien », colle ta clé Groq (`gsk_…`) sur la ligne « Clé Groq », puis « Enregistrer ». Les clés restent sur l'appareil (jamais dans la synchro ni dans les fichiers de secours). Au premier lancement de la journée, l'appli interroge Groq (6 recherches web) puis fusionne le résultat avec les offres du scan GitHub. « Scanner maintenant » relance à la demande. Un seul scan tourne à la fois : pendant un scan, « Enregistrer », « Scanner maintenant » et la zone sont grisés. Si Groq demande d'attendre, le décompte (calculé sur l'heure réelle) indique la recherche en cours et le numéro d'essai ; Groq peut imposer une pause plus longue à chaque essai (quota par minute).
Le scan GitHub (secrets IBODE_GROQ_KEY / IBODE_LBA_TOKEN) devient facultatif : il ne sert que pour un scan chaque jour appli fermée.

## Deux appareils : ce qui se synchronise
Avec la synchro en ligne (même clé JSONBin + même ID de bin), les pistes, statuts, relances, offres vues ou masquées, modèles de mail, **le dernier scan et les résultats de l'onglet « Emploi 3ᵉ année »** passent d'un appareil à l'autre. Au démarrage, l'appli synchronise d'abord, puis ne relance un scan que si le dernier a plus de 24 h : tu ne consommes pas deux fois ton quota Groq. Un « Scanner maintenant » synchronise d'abord, puis scanne ; deux scans faits en même temps sur deux appareils sont fusionnés à la synchro suivante. Un nouveau scan ajoute ses trouvailles à celles des précédents (même faites sur un autre appareil) : une offre n'est retirée qu'au bout de 21 jours, ou si le scan GitHub ne la contient plus. Les clés (Groq, La bonne alternance, JSONBin) et la zone de recherche se saisissent une fois par appareil et ne sont jamais envoyées dans le bin. Sans synchro en ligne, rien ne passe d'un appareil à l'autre : utilise alors les boutons « Secours : exporter / importer un fichier ».

## Relances en copie cachée
Onglet « Suivi candidatures » > « Préparer » : une fenêtre affiche les destinataires en Cci, l'objet et le message déjà remplis (modèle de relance modifiable dans « Modèle de mail »). Boutons : ouvrir dans la messagerie, Gmail, Outlook, copier les adresses ou le message, puis « Marquer comme envoyé ».


Le scan GitHub est facultatif : il tourne chaque jour appli fermée. GitHub le lance, puis range le résultat dans `offres.json` **et dans `index.html`** (une copie des offres est intégrée à la page). L'appli lit `offres.json` à l'ouverture et, s'il est introuvable (page ouverte en local, hors ligne), utilise la copie intégrée. La clé Groq saisie dans l'appli reste sur l'appareil ; elle n'est copiée sur GitHub que si tu utilises « Envoyer les clés » (secret chiffré).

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
- Sans synchro en ligne, tes pistes et statuts restent dans ton navigateur ; avec elle, ils sont fusionnés entre tes appareils par ton bin JSONBin privé. Jamais dans le dépôt GitHub : seul `offres.json` (offres publiques) y est.

## Envoyer les clés vers GitHub depuis l'appli
Le scan quotidien s'exécute sur GitHub : il lit les **secrets** du dépôt, pas les champs de l'appli. Sans secret, rien ne se met à jour. L'encadré « 🔑 Envoyer mes clés vers GitHub » (section Scan quotidien) les crée pour toi : la clé est chiffrée dans le navigateur avant l'envoi (jamais en clair, jamais dans un fichier du dépôt public).
1. Sur github.com > Settings > Developer settings > Personal access tokens > Fine-grained tokens > « Generate new token » : Repository access = « Only select repositories » (ton dépôt radar) ; Repository permissions : **Secrets** = Read and write, **Actions** = Read and write ; expiration courte (30 jours).
2. Dans l'appli : le dépôt est prérempli d'après l'adresse de la page (sinon saisis compte/nom), colle le jeton (la clé envoyée est celle de la ligne « Clé Groq » de l'appli).
3. « Envoyer les clés (chiffrées) » crée ou remplace `IBODE_GROQ_KEY`. Puis « Lancer le scan maintenant » (3 à 5 min), et rouvre l'appli.
Sans jeton : les trois liens « Sans jeton » de l'encadré ouvrent directement la page de création de clé Groq, la page « nouveau secret » de ton dépôt (nom `IBODE_GROQ_KEY`, valeur = la clé) et le lancement du scan.
4. Le jeton n'est pas conservé (vidé au rechargement de la page) ; la clé Groq reste dans l'appli, sur l'appareil. Tu peux révoquer le jeton ensuite.

## Synchro en ligne entre appareils (JSONBin)
1. Sur jsonbin.io (compte gratuit) > API Keys : copie la **Master Key**. N'utilise **pas** le bin du radar BTS : le radar IBODE crée le sien.
2. Premier appareil : dans « ☁ Synchro en ligne », colle la clé, laisse l'ID vide, « Synchroniser ». Un bin privé est créé et son **ID** s'affiche.
3. Autre appareil : colle la même clé et cet ID, « Synchroniser ».
4. Ensuite la synchro est automatique : à l'ouverture, au retour sur l'appli, au retour du réseau et 4 s après chaque modification (même faite pendant une synchro). Pistes, statuts, dates d'envoi, relances, suppressions, modèle de mail et « max / mail » sont fusionnés : la version la plus récente de chaque piste gagne, rien n'est écrasé. Les clés ne figurent jamais dans les données synchronisées.
5. Limite du palier gratuit JSONBin : 100 ko par bin. Au-delà de 90 ko, l'appli compresse automatiquement les données (gzip) ; si l'écriture reste impossible, elle l'affiche au lieu d'échouer en silence. « Annuler » reste valable après une synchro.
6. Si l'ID saisi est celui d'un autre radar (BTS), l'appli refuse d'écrire : laisse l'ID vide pour créer un bin dédié.
7. **iPhone** : l'appli installée sur l'écran d'accueil (Partager > Sur l'écran d'accueil) a son propre stockage, distinct de Safari : saisis-y la clé et l'ID une fois. Safari peut effacer les données d'un site peu visité ; avec la synchro, elles reviennent à la prochaine ouverture.
8. L'indicateur sous le titre (« ☁ Synchro active · dernière le … ») montre si l'appareil est bien relié ; « Synchro en échec » signale un problème (clé, ID, réseau).
- Les boutons « Secours : exporter / importer un fichier » restent disponibles en dépannage.

## Emploi pendant les études (étudiante infirmière 3ᵉ année, Rennes)
Onglet « 💼 Emploi 3ᵉ année » : 4 recherches web Groq (aide-soignante ou faisant fonction en cliniques, CHU et EHPAD ; contrat d'allocation d'études ; pré-embauche infirmière diplômée 2027 ; CDD, vacations et missions d'été). Même clé Groq que le radar IBODE (ligne « Clé Groq »). Seules les offres de Rennes et alentours sont gardées ; les résultats sans lien https ou hors sujet sont écartés. Chaque carte propose « Voir l'annonce », « Ajouter au suivi » et « Masquer ». Les résultats sont conservés 45 jours et suivent la synchro en ligne (JSONBin) : une recherche faite sur le PC apparaît aussi sur l'iPhone ; la clé Groq reste propre à chaque appareil. Le scan GitHub ne couvre que l'alternance IBODE. Les liens sont fournis par l'IA : vérifie chaque annonce.
