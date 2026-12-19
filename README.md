# Takwira · ASP.NET Core et Angular

Application web de réservation de terrains de football en Tunisie. Les joueurs recherchent un créneau par délégation ou GPS. Les propriétaires gèrent leurs terrains et les blocages. Les administrateurs valident les fiches et gèrent les accès.

![Takwira](public/hero.webp)

## Lancer la démo

Prérequis : SDK .NET 10, Node.js 22.12+ ou 24 et npm. Ouvrir `Takwira.slnx` dans l’IDE pour le backend. Ouvrir `Web/` pour le frontend Angular 20.

Depuis la racine, exécuter dans cet ordre :

```sh
npm --prefix Web ci
npm --prefix Web test
npm --prefix Web run build
dotnet test Takwira.slnx
dotnet run --project Api -- --Demo true
```

Ouvrir [http://127.0.0.1:5000](http://127.0.0.1:5000). Dans **Connexion**, sélectionner Joueur (Yassine ou Nour), Propriétaire (Amine) ou Administrateur (Salma). Utiliser le nom du profil pour se déconnecter. La démo initialise six terrains fictifs dans `Api/data/demo.sqlite`. Utiliser uniquement en local, sans proxy public.

Node.js sert à construire Angular. Le seul serveur applicatif requis après compilation est ASP.NET Core. Les anciens scripts JavaScript éventuellement présents dans le dépôt ne participent ni au build ni à la publication de cette version.

## Trouver des joueurs

1. Dans une démo neuve, se connecter comme **Yassine** et réserver **Marsa Foot Club** en 7 × 7. Le propriétaire choisit les formats proposés dans la fiche du terrain.
2. Dans **Mes réservations**, choisir **Trouver des joueurs**, sélectionner deux places et envoyer la demande. Le nombre de places concerne uniquement l’équipe de l’organisateur.
3. Ouvrir une fenêtre de navigation privée sur la même démo, choisir **Nour**, puis la cloche. Sélectionner **Rejoindre le match** et confirmer. Dans la première fenêtre, le nom de Nour apparaît et il reste une place.
4. Dans **Mes matchs → Alertes**, désactiver les futures invitations ou choisir un format précis. Dans **Mes réservations**, l’organisateur peut arrêter la recherche sans annuler le terrain. Un participant peut quitter le match.

Les notifications sont enregistrées en base et consultables dans l’application. Une page visible se met à jour toutes les 12 secondes et à son retour au premier plan. Aucun SMS, e-mail ou push système n’est envoyé. Les comptes démo sont fictifs. Sur une ancienne base, les terrains conservent leur format initial. Pour un essai multiformat, modifier un terrain libre, puis le faire valider par l’administrateur.

## Développement

- **API** — `dotnet watch --project Api run -- --Demo true`. Pour lancer sans surveillance, reprendre la commande de démo.
- **Angular** — dans un second terminal, `npm --prefix Web start`, puis [http://localhost:4200](http://localhost:4200). Le proxy transmet les appels `/api` au port 5000.
- **Tests** — `dotnet test Takwira.slnx`. Les tests d’intégration utilisent des bases SQLite temporaires. Dans le frontend, `npm --prefix Web test` exerce les filtres et le classement des réservations avec le lanceur de tests de Node.js.
- **Publication** — terminer `npm --prefix Web run build` avant `dotnet publish Api -c Release -o artifacts/publish`. Angular remplace le contenu généré de `Api/wwwroot`. Lancer ensuite `dotnet Takwira.Api.dll` depuis le dossier publié.

## Où faire une modification ?

| Besoin | Point de départ |
| --- | --- |
| Prix, horaires et durées | `Domain/Slot.cs` et `Domain/Pitch.cs` |
| Réservation, annulation et blocage | `Application/BookingService.cs` |
| Recherche et centres géographiques | `Application/DiscoveryService.cs` |
| Validation et visibilité des terrains | `Application/PitchService.cs` |
| Requêtes SQL et schéma | `Infrastructure/Catalog.cs`, `CalendarStore.cs` et `Schema.sql` |
| Sessions et connexion | `Api/CurrentSession.cs`, `Application/AccountService.cs` et `Infrastructure/Passwords.cs` |
| Routes HTTP | `Api/Endpoints.cs` |
| Routes Angular et permissions de navigation | `Web/routes.ts` |
| Démarrage Angular | `Web/main.ts`, `Web/app.module.ts`, `Web/app.component.ts` |
| Clients HTTP et modèles | `Web/core/*.api.ts`, `Web/api.service.ts` et `Web/models.ts` |
| Équipe et inscriptions | `Domain/TeamRequest.cs`, `Application/MatchService.cs`, `Application/ParticipationService.cs` |
| Invitations et préférences | `Application/InboxService.cs`, `Infrastructure/MatchStore.cs`, `Web/match-inbox.service.ts` |
| Écrans | Couples `.ts` et `.html` dans `Web/` pour account, explore, pitches, schedule, matches et users |
| Thème et composants partagés | `Web/styles.css`, `Web/ui/`, `Web/shared.ts` et `public/` |

Voir [les dépendances et le parcours de réservation](ARCHITECTURE.md).

## Démarrer sans données de démonstration

Au premier démarrage, fournir un e-mail et un mot de passe administrateur de 12 à 128 caractères. Exemple Bash avec saisie masquée :

```bash
read -r -p "E-mail administrateur > " ADMIN_EMAIL
read -r -s -p "Mot de passe > " ADMIN_PASSWORD
echo
ADMIN_EMAIL="$ADMIN_EMAIL" ADMIN_PASSWORD="$ADMIN_PASSWORD" dotnet run --project Api
unset ADMIN_EMAIL ADMIN_PASSWORD
```

Aux lancements suivants, `dotnet run --project Api` suffit. Les comptes publics sont limités aux joueurs et propriétaires. Le premier terrain apparaît après validation par l’administrateur.

| Variable | Usage |
| --- | --- |
| `DataDirectory` | Dossier persistant des bases, par défaut `data` sous la racine de l’API |
| `ASPNETCORE_URLS` | Adresse d’écoute hors démo |
| `SECURE_COOKIE=1` | Cookies HTTPS derrière un proxy TLS |
| `ADMIN_EMAIL` et `ADMIN_PASSWORD` | Création du premier administrateur |
| `Demo=true` | Mode local avec profils accessibles sans mot de passe |

Avec Docker, construire avec `docker build -t takwira .`, monter un volume inscriptible sur `/data`, exposer le port interne 8080 et fournir les variables administrateur au premier démarrage. Utiliser HTTPS pour l’accès public et la géolocalisation.

## Reprise des données Node.js

1. Arrêter les écritures de la version précédente et effectuer une sauvegarde SQLite cohérente, par exemple avec `.backup` dans sqlite3.
2. Placer une **copie** de la sauvegarde sous `Api/data/takwira.sqlite` ou dans le répertoire configuré. Garder la base d’origine intacte.
3. Lancer sans `--Demo true`. Le schéma des comptes, terrains, favoris et réservations reste compatible. Les comptes scrypt passent au format ASP.NET Identity à la première connexion réussie.
4. Contrôler les comptes, les créneaux et les tarifs sur la copie avant toute bascule. Pour revenir à la version initiale, utiliser la sauvegarde d’origine. La version Node.js ne lit pas les nouveaux mots de passe Identity.

Les photos sont illustratives, les centres des délégations approximatifs et le règlement se fait sur place. Le projet ne réalise pas de paiement en ligne. Avant une mise en service, prévoir des sauvegardes, une supervision, la récupération des mots de passe et une limitation de débit par adresse réelle au niveau du proxy.
