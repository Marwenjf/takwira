# Takwira

Application web responsive de réservation de terrains de football en Tunisie. Interface en français, prix en dinars tunisiens et horaires de Tunis.

![Takwira](public/hero.webp)

## Démarrage rapide

Installer Node.js 24 ou supérieur avec npm. Ouvrir un terminal dans le dossier contenant `package.json`. Aucune dépendance npm à installer.

```sh
npm run demo
```

Ouvrir [Takwira en local](http://127.0.0.1:3000). Cliquer sur **Connexion** puis sur **Joueur**, **Propriétaire** ou **Administrateur**. Pour changer de profil, cliquer sur le nom puis sur **Déconnexion**. Le serveur de démonstration écoute uniquement sur la boucle locale. Les six terrains, les comptes et les adresses sont fictifs. Les images sont des illustrations générées.

### Parcours de vérification

1. Depuis **Explorer**, choisir La Marsa, demain et 18 h. Ouvrir **Filtres** pour changer le rayon, le format, le plafond de prix ou le tri.
2. Cliquer sur **Réserver**, choisir le profil **Joueur**, puis confirmer. Le montant est dû sur place. Le créneau apparaît dans **Mes réservations** et disparaît de la recherche.
3. Avec le profil **Propriétaire**, ouvrir **Réservations** puis **Mes terrains**. Modifier un tarif ou bloquer un créneau libre. Ajouter un terrain avec sa délégation, son adresse et ses coordonnées décimales.
4. Avec le profil **Administrateur**, valider ce terrain. Vérifier sa présence dans **Explorer** après déconnexion. Tester la suspension d'un compte créé pour les essais.
5. Annuler la réservation avant le début du match pour libérer le créneau.

La démo garde son état entre deux lancements dans `data/demo.sqlite`. Pour repartir de zéro, arrêter le serveur et déplacer les fichiers `data/demo.sqlite*` dans un dossier de sauvegarde. Ne jamais exposer la démo via un proxy public.

## Utilisation sans données fictives

Au premier démarrage uniquement, fournir l'adresse et le mot de passe du premier administrateur. Exemple sous Bash, avec saisie masquée du mot de passe de 12 à 128 caractères.

```bash
read -r -p "E-mail administrateur > " ADMIN_EMAIL
read -r -s -p "Mot de passe > " ADMIN_PASSWORD
echo
ADMIN_EMAIL="$ADMIN_EMAIL" ADMIN_PASSWORD="$ADMIN_PASSWORD" npm start
unset ADMIN_PASSWORD ADMIN_EMAIL
```

Après initialisation, `npm start` suffit. La base `data/takwira.sqlite` est indépendante de la démo. Les inscriptions publiques permettent de créer des comptes joueur ou propriétaire uniquement. Pour publier le premier terrain, créer un compte propriétaire, saisir la fiche, puis se connecter en administrateur pour la valider.

| Variable | Valeur par défaut | Fonction |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Adresse d'écoute hors démo |
| `PORT` | `3000` | Port HTTP |
| `SECURE_COOKIE` | `0` | Mettre à `1` derrière HTTPS |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Aucune | Initialisation de l'administrateur |

En hébergement, utiliser une seule instance Node avec un répertoire `data/` persistant, des sauvegardes SQLite cohérentes et un reverse proxy HTTPS qui conserve l'en-tête Host. La géolocalisation nécessite l'autorisation du navigateur et un contexte sécurisé ou localhost. Prévoir une limitation des tentatives d'accès par adresse au niveau du proxy. Le limiteur applicatif utilise l'adresse du pair TCP. Un proxy partagé peut donc regrouper plusieurs utilisateurs. Les sessions durent sept jours. Le serveur charge les ressources statiques au lancement, le redémarrer après une modification.

## Fonctionnement

- **Joueur** — recherche publique, délégation de résidence enregistrée dans le profil, position GPS ponctuelle, favoris disponibles pour le créneau, réservation et annulation. La position de recherche sert au calcul des distances sans être enregistrée dans SQLite.
- **Propriétaire** — ajout et modification de ses propres terrains, horaires quotidiens, tarifs, visibilité, blocage et libération des créneaux, suivi des réservations. Un changement de nom, de format ou de localisation exige une nouvelle validation.
- **Administrateur** — validation ou retrait des terrains, suspension ou réactivation des comptes non administrateurs, consultation et annulation des réservations. Masquer un terrain ou suspendre un compte ne supprime pas les réservations existantes.

Les recherches couvrent les 90 prochains jours. Les départs se font toutes les 30 minutes pour une durée de 60, 90 ou 120 minutes, sans dépasser minuit. Le serveur recalcule le total. Un déclencheur SQLite refuse les chevauchements par terrain et par joueur, y compris les réservations simultanées. Deux matchs consécutifs sans chevauchement restent possibles.

Les distances sont calculées à vol d'oiseau. Les centres intégrés dans `availability.js` sont approximatifs et ne constituent pas un référentiel administratif exhaustif. Les autres délégations deviennent disponibles dès publication d'un terrain. Le centre utilisé pour celles-ci est la moyenne des coordonnées des terrains publiés sous ce nom. L'option **Toute la Tunisie** désactive la limite de distance.

## Code et tests

| Fichier | Rôle |
| --- | --- |
| `server.js` | Serveur HTTP, ressources publiques et contrôle des requêtes |
| `api.js` | Sessions, autorisations et opérations métier |
| `database.js` | Schéma SQLite, hachage scrypt et données de démonstration |
| `availability.js` | Heure locale, disponibilité et calcul de distance |
| `public/` | Interface JavaScript, styles, manifeste et illustrations |
| `test/` | Tests HTTP, concurrence, droits et parcours avec document simulé |

```sh
npm test
```

Les tests utilisent des bases en mémoire. Le test de parcours utilise les gestionnaires JavaScript avec un document simulé. Vérifier également les contrôles natifs de date, la géolocalisation et la mise en page sur téléphone avant diffusion.

Cette première version ne traite aucun paiement en ligne. Elle ne comprend pas d'envoi d'e-mails, de réinitialisation de mot de passe, de connexion sociale ou d'import de photos personnelles. Avant une ouverture au public, prévoir ces fonctions selon les besoins, la vérification des propriétaires, les règles de confidentialité et un test de restauration des sauvegardes.
