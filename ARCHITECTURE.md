# Architecture de Takwira

Chaque couche du backend est un projet C# distinct. Les références se vérifient dans les fichiers de projet.

| Projet | Références internes | Responsabilité |
| --- | --- | --- |
| Domain | Aucune | Contraintes des créneaux, tarifs, distances, profils et terrains |
| Application | Domain | Cas d’utilisation et contrats de persistance |
| Infrastructure | Application | SQLite, Dapper, comptes, sessions, compatibilité des mots de passe |
| Api | Application, Infrastructure | Assemblage des services, endpoints, sessions HTTP, erreurs et fichiers statiques |
| Tests | Api | Tests xUnit du domaine et du serveur avec de vraies bases SQLite temporaires |

Angular consomme les endpoints HTTP depuis un service typé. Le routeur charge les écrans à la demande. Les composants gèrent les formulaires et les signaux. Les règles d’accès sont vérifiées côté serveur indépendamment des gardes Angular.

## Angular 20 avec NgModule

`Web/main.ts` démarre `AppModule`. Ce module déclare `AppComponent`, le bandeau de navigation (`HeaderComponent` dans `app.ts`) et `AccountComponent`. Il initialise la session avant la navigation et configure le client HTTP. `AppComponent` affiche le bandeau, la route active, la fenêtre de compte et les messages.

`AppRoutingModule` enregistre les routes et les gardes de `routes.ts`. Chaque composant est déclaré dans un seul module avec `standalone: false`. Les cinq modules de fonctionnalités utilisent `loadChildren` et `RouterModule.forChild`.

| Route | Module chargé | Composants principaux |
| --- | --- | --- |
| `/`, `/favoris` | ExploreModule | ExploreComponent, OfferCardComponent |
| `/reservations` | ScheduleModule | ScheduleComponent, RosterComponent |
| `/matchs` | MatchesModule | MatchesComponent |
| `/terrains` | PitchesModule | PitchesComponent |
| `/utilisateurs` | UsersModule | UsersComponent |

`SharedModule` expose les icônes, les adresses et les fenêtres modales. Les cartes et le suivi des effectifs restent dans le module qui les utilise. Une carte reçoit une offre et émet une intention de réservation ou de mise en favori. Le composant de la page décide ensuite de demander une connexion ou d’appeler le service métier.

## Choix de conception et principes SOLID

| Principe | Application concrète |
| --- | --- |
| Responsabilité unique | `MatchService` ouvre et ferme les recherches. `InboxService` gère les invitations reçues et les préférences. `ParticipationService` traite les inscriptions et les départs. |
| Ouvert à l’extension | Un nouvel écran peut ajouter son module et sa route sans modifier le composant racine. Un nouveau client métier réutilise `ApiClient` pour le transport HTTP. |
| Substitution | Une autre implémentation d’un contrat de persistance doit conserver les résultats et les refus observables. La dernière place ne doit pouvoir être attribuée qu’une fois, même sous concurrence. |
| Ségrégation des interfaces | `IMatchInbox`, `IMatchRequests` et `IParticipationStore` séparent les opérations. Les services qui consultent une réservation reçoivent `IBookingReader` sans accès aux écritures du calendrier. |
| Inversion des dépendances | Les contrats résident dans Application. Infrastructure fournit les adaptateurs SQLite et `Api/Program.cs` les associe aux interfaces pour chaque requête HTTP. |

La réservation et le blocage disposent de méthodes distinctes. Elles vérifient les droits propres à chaque usage avant de partager le contrôle du créneau et son enregistrement. Les règles de capacité sont testables dans `Domain/TeamRequest.cs` sans base de données. Les écritures liées à une même opération partagent une transaction.

Pour ajouter un filtre de recherche, modifier `Web/core/offer-filters.ts`, compléter `Web/core/rules.test.mjs`, puis mettre à jour le formulaire dans `Web/explore.html`. Pour changer le rythme d’actualisation, modifier `Web/core/refresh.service.ts`. Le planning et la boîte d’invitations utilisent le même service et libèrent leurs abonnements quand le composant ou la session change.

## De la recherche à la confirmation

1. Le joueur envoie une date civile de Tunis, le début en minutes depuis minuit et une durée de 60, 90 ou 120 minutes. Le GPS est facultatif. Les départs se font toutes les 30 minutes, sur un horizon de 90 jours.
2. Le catalogue écarte les terrains masqués, non validés, fermés ou occupés, ainsi que ceux d’un compte suspendu. Le service calcule la distance à vol d’oiseau, filtre par rayon puis fournit le montant attendu.
3. La réservation ouvre une transaction SQLite en écriture. Le serveur relit le terrain, vérifie les droits, les horaires et le montant. Si le tarif a changé depuis la recherche, le client reçoit une réponse HTTP 409.
4. Le déclencheur SQLite refuse un chevauchement pour le terrain ou le joueur. Un blocage sans joueur suit les mêmes contraintes de terrain. Deux créneaux contigus sont permis.
5. Une annulation conserve la ligne pour l’historique. Un changement du lieu ou du format est refusé en présence de réservations futures incompatibles.

## Contrat HTTP

| Méthode | Chemin | Accès |
| --- | --- | --- |
| GET | /api/session | Public, session et heure de Tunis |
| POST | /api/auth/register, /api/auth/login, /api/auth/logout | Comptes |
| POST | /api/auth/demo/{role} | Démo uniquement |
| PUT | /api/me/home | Utilisateur connecté |
| POST | /api/pitches/search | Public |
| GET | /api/pitches | Propriétaire ou administrateur |
| POST, PUT | /api/pitches, /api/pitches/{id} | Propriétaire du terrain |
| PUT | /api/pitches/{id}/visibility | Propriétaire du terrain |
| PUT | /api/pitches/{id}/approval | Administrateur |
| PUT | /api/pitches/{id}/favorite | Joueur |
| GET, POST | /api/bookings | Liste selon le profil, réservation par le joueur |
| POST | /api/bookings/blocks | Propriétaire du terrain |
| DELETE | /api/bookings/{id} | Joueur concerné, propriétaire ou administrateur |
| GET, PUT | /api/users, /api/users/{id}/access | Administrateur |

## Invitations liées aux réservations

Le propriétaire définit plusieurs formats parmi 5, 6, 7, 8 et 11 joueurs par équipe. Le champ facultatif `size` de la réservation désigne le format choisi. Sans ce champ, le format par défaut du terrain est conservé. La migration SQLite reprend les formats existants sans transformer les blocages en matchs. Sauvegarder la base avant mise à jour.

| Méthode | Route | Usage |
| --- | --- | --- |
| POST | /api/matches/{id}/request | L’organisateur indique `{"needed":2}`. La réponse donne le nombre de destinataires |
| DELETE | /api/matches/{id}/request | Clôture définitive de la recherche, avec maintien des participations |
| GET | /api/matches | Invitations disponibles et participations à venir du joueur connecté |
| PUT | /api/matches/{id}/read | Marquage individuel comme lu |
| PUT | /api/matches/{id}/participation | `{"on":true}` pour rejoindre et `{"on":false}` pour quitter |
| GET, PUT | /api/matches/preferences | `{"enabled":true,"format":0}` pour le ciblage habituel |

L’identifiant de chaque route est celui de la réservation. L’organisateur occupe une place de son équipe. Il peut demander entre 1 et N − 1 joueurs. Une seule diffusion réussie est possible. En l’absence de destinataire, la transaction est annulée et une nouvelle tentative reste possible.

Le ciblage est calculé au moment de la diffusion. Il inclut les joueurs actifs disponibles qui ont ce terrain en favori, habitent la délégation ou ont déjà joué sur le terrain, dans la délégation, avec cet organisateur ou dans ce format. Seuls les matchs terminés et non annulés comptent pour l’historique. Un format explicite abonne à ce seul format dans toutes les zones. Les paramètres concernent les nouvelles demandes. Aucune position GPS n’est transmise pour le ciblage.

La clé (réservation, joueur) évite les doublons. Les écritures SQLite sérialisent le contrôle des places et les conflits d’horaires. Une place libérée redevient accessible aux autres invités si la recherche reste ouverte. L’annulation retire les invitations et avertit les participants jusqu’à l’heure de début prévue. Les joueurs invités ne voient pas les adresses e-mail ni les autres participants. Les noms des personnes inscrites sont visibles dans les réservations de l’organisateur.

## Sessions HTTP

Pour les écritures, envoyer `X-Takwira: web` avec le cookie de session HttpOnly. Le frontend et l’API sont servis sur la même origine. La session expire après sept jours. Suspendre le compte invalide ses sessions. Les écritures SQLite sont sérialisées et cette implantation vise une instance applicative.

Exemple de recherche avec une date future à adapter :

```json
{
  "area": "La Marsa",
  "gps": null,
  "radius": 5,
  "slot": { "day": "2026-12-21", "start": 1080, "duration": 90 }
}
```

Pour ajouter une fonctionnalité, commencer par la règle métier et son test. Ajouter ensuite le contrat dans Application, son implémentation dans Infrastructure, la route dans Api et enfin le client Angular.
