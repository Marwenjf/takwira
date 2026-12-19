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
