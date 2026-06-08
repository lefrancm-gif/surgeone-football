# SurgeOne Football ⚽🤖

Jeu de football arcade **4 contre 4** dans l'univers **Surgitec Robotics**.
Les joueurs sont des robots **SurgeOne** (base mobile navy + bras articulé blanc + tête lumineuse verte/ambre).
Charte graphique Surgitec respectée : **navy `#0B0F1C` · ambre `#F5A623` · vert LED `#2ED8A0` · blanc**.

3 villes : **Montpellier** (orange) · **Amiens** (bleu) · **Paris** (rouge).

---

## ▶️ Lancer le jeu

**Le plus simple :** double-cliquer sur `index.html` — le jeu s'ouvre dans le navigateur (Chrome, Edge ou Safari), sur **PC et Mac**.

> Si les polices ou le logo n'apparaissent pas en `file://`, lancer un petit serveur local :
> ```bash
> cd surgeone_football
> python3 -m http.server 8000
> # puis ouvrir http://localhost:8000
> ```

Aucune installation, aucune dépendance : 100 % HTML5 + Canvas + JavaScript.

---

## 🎮 Commandes

### Manette (PC / Mac) — recommandé
Branche une manette (Xbox, PlayStation, générique) et appuie sur un bouton pour qu'elle soit détectée.

| Action | Bouton |
|---|---|
| Déplacement | Stick gauche |
| Passe courte (appui) / **longue** (maintien) | A / ✕ |
| **Centre lobé** (passe aérienne transversale) | LB / L1 |
| Tir (maintenir = puissance) | B / ◯ |
| Tacle / Changer de robot | X / ▢ |
| **Course rapide** (sprint, endurance) | RT / R2 |
| **Course lente** (contrôle, dribble serré) | LT / L2 |
| Pouvoir spécial (jauge pleine) | Y / △ |
| Pause | Start |

### Clavier — Joueur 1
`Z Q S D` / flèches : déplacement · `Espace` : tir (maintenir) · `J` : passe courte (**maintien = longue**) · `H` : **centre lobé** · `K` : tacle/changer · `Maj` : course rapide · `C` : **course lente** · `L` : spécial · `Échap` : pause

### Clavier — Joueur 2 (mode 2 joueurs sans 2ᵉ manette)
Flèches : déplacement · `.` : tir · `,` : passe · `P` : centre lobé · `M` : tacle/changer · `/` : sprint · `\` : lent · `N` : spécial

---

## 🏟️ Modes de jeu

- **Match Amical** — choisis ton équipe et ton adversaire parmi les 3 villes, 1 ou 2 joueurs, durée et difficulté réglables.
- **Championnat** — **compose ta Dream Team** : recrute librement 4 robots SurgeOne parmi tous les modèles, nomme et colore ton club, puis affronte les 3 villes en saison (toutes-rondes, classement, points).
- **Coupe des Villes** — **ville contre ville** : chaque cité aligne son effectif officiel de 4 robots. Gagne le mini-tournoi pour soulever la coupe.

Chaque robot a des stats (Vitesse / Puissance / Contrôle / Défense) et un **pouvoir spécial** :
Tir Laser · Passe Chirurgicale · Champ Stérile · Dash Opératoire · Bras Télescopique · Frappe Pivot · Surcharge.

---

## 📁 Structure

```
surgeone_football/
├─ index.html      # écrans (menu, setup, match, classement)
├─ styles.css      # charte graphique Surgitec
├─ game.js         # moteur : physique, IA, manette, modes, rendu robot
└─ assets/
   ├─ surgitec_logo.png          # logo blanc (menu)
   ├─ surgitec_logo_full.png     # logo complet
   └─ surgeone_robot_poster.png  # rendu officiel du robot
```

---

## 🌐 Compétition en ligne (implémentée)

Match **1 contre 1 sur Internet**, en **pair-à-pair WebRTC** via PeerJS — **aucun serveur à héberger** (signalisation cloud gratuite + STUN Google).

**Comment jouer :**
1. Les deux joueurs ouvrent le jeu (idéalement publié en ligne, voir ci-dessous) et cliquent **Compétition en ligne**.
2. Joueur 1 → **Héberger** → choisit les villes + durée → **Créer la partie** → un **code** à 4 caractères s'affiche.
3. Joueur 2 → **Rejoindre** → saisit le code → la partie démarre dès la connexion établie.
4. L'hôte joue la **ville A**, l'invité la **ville B**. Manette ou clavier (commandes Joueur 1 de chaque côté).

**Architecture** — *hôte-autoritaire* : l'hôte fait tourner le moteur (`step()`), applique ses commandes (équipe A) et celles reçues de l'invité (équipe B), puis diffuse un instantané d'état ~30 Hz. L'invité envoie ses commandes et **affiche l'état reçu, lissé** (interpolation). Le badge en haut indique la latence.

> **Pour jouer entre deux machines distantes**, héberge les fichiers statiques (Vercel / Netlify / GitHub Pages) et partage l'URL : chacun ouvre la page, puis échange le code. En local (`file://` ou même réseau) ça fonctionne aussi.
>
> *Note :* la signalisation passe par le broker public PeerJS. Pour de la production, on peut self-héberger un PeerServer et ajouter un serveur TURN (réseaux très restrictifs).

---

© Surgitec Robotics · Univers SurgeOne
