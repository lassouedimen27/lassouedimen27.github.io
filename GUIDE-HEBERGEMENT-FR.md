# Mettre le site en ligne, étape par étape

Ce guide met le site et son tableau de bord en ligne sur **le compte GitHub et le compte Supabase de la propriétaire du site**.
Tout est gratuit, rien n'est à installer et il n'y a pas de code à écrire : on copie des fichiers et deux valeurs d'un site à l'autre.
Comptez environ 45 minutes, une seule fois.

Dans ce guide, `IDENTIFIANT` est le nom d'utilisateur GitHub du compte (en haut à droite sur github.com, sous la photo).
Le site sera à l'adresse `https://IDENTIFIANT.github.io/imen-lassoued/` et le tableau de bord à la même adresse suivie de `admin/`.

> **Conseil.** Si vous êtes déjà connecté(e) à un autre compte GitHub ou Supabase dans votre navigateur, faites tout ce guide dans une
> **fenêtre de navigation privée** (Ctrl + Maj + N dans Chrome ou Edge). Vous êtes ainsi sûr(e) de travailler sur le bon compte.

## Ce qu'il vous faut

- le dossier `imen-lassoued` (décompressez le fichier `imen-lassoued.zip` si vous l'avez reçu en .zip) ;
- l'accès au compte GitHub et au compte Supabase ;
- l'accès à la boîte e-mail du compte Supabase (pour le mot de passe oublié du tableau de bord).

---

## Partie 1. La base de données (Supabase)

1. Allez sur [supabase.com/dashboard](https://supabase.com/dashboard) et connectez-vous au compte.
2. **New project**. Si on vous demande une organisation, gardez celle proposée (formule gratuite, « Free »).
   - Name : `imen-lassoued`
   - Database Password : cliquez sur **Generate a password** et gardez-le dans un endroit sûr. Le site n'en a jamais besoin.
   - Region : **Central EU (Frankfurt)**, la plus proche de la Tunisie.

   Cliquez sur **Create new project** et attendez une ou deux minutes que le projet soit prêt.
3. **Créer les tables et les règles de sécurité.** Menu de gauche : **SQL Editor** > **New query**.
   Ouvrez avec le Bloc-notes le fichier `supabase/migrations/20261218000000_portfolio.sql` du dossier, copiez **tout** (Ctrl + A puis Ctrl + C),
   collez dans Supabase, puis **Run**. Si Supabase parle d'une « destructive operation », confirmez : c'est normal et sans risque.
   En bas, vous devez lire « Success. No rows returned ».
4. **Fermer les inscriptions.** **Authentication** > **Sign In / Providers** : désactivez **Allow new users to sign up**, puis **Save**.
   Ainsi, personne d'autre ne peut se créer un compte.
5. **Créer le compte du tableau de bord.** **Authentication** > **Users** > **Add user** > **Create new user** :
   - l'adresse e-mail **du compte Supabase** (c'est elle qui permet de recevoir « Mot de passe oublié » sans autre réglage) ;
   - un mot de passe long, utilisé nulle part ailleurs ;
   - cochez **Auto Confirm User**, puis **Create user**.
6. **En faire l'administratrice.** Retour dans **SQL Editor** > **New query**, collez cette ligne en mettant la même adresse, puis **Run** :

   ```sql
   select public.add_admin('ADRESSE-EMAIL');
   ```

7. **Indiquer où se trouve le tableau de bord.** **Authentication** > **URL Configuration** :
   - **Site URL** : `https://IDENTIFIANT.github.io/imen-lassoued/admin/` puis **Save** ;
   - **Redirect URLs** > **Add URL** : la même adresse, puis **Save**.

   N'oubliez pas le `/` à la fin.
8. **Noter les deux valeurs pour la partie 2.** Cliquez sur **Connect** (en haut de la page du projet). Il vous faut :
   - la **Project URL**, de la forme `https://abcdefghijklmnop.supabase.co` ;
   - la **publishable key**, qui commence par `sb_publishable_`.

   Vous les trouvez aussi dans **Project Settings** > **API Keys** (la clé) et **Project Settings** > **Data API** (l'URL).

> Ces deux valeurs sont publiques par nature : elles sont envoyées au navigateur de chaque visiteur, et les règles de l'étape 3 protègent le contenu.
> **N'utilisez jamais** une clé qui commence par `sb_secret_` ou qui s'appelle `service_role`. Le site refuse d'ailleurs de se construire avec.

## Partie 2. Le site (GitHub)

1. Connectez-vous sur [github.com](https://github.com) au compte qui hébergera le site.
2. **Créer le dépôt.** En haut à droite : **+** > **New repository**.
   - Owner : le bon compte (vérifiez le nom affiché).
   - Repository name : `imen-lassoued`
   - **Public** (GitHub n'héberge gratuitement que les dépôts publics ; le code ne contient aucun mot de passe ni donnée privée).
   - Ne cochez rien d'autre, puis **Create repository**.
3. **Envoyer les fichiers.** Sur la page du dépôt vide, cliquez sur le lien **uploading an existing file**.

   **Important : n'utilisez pas le lien « choose your files ».** La fenêtre qu'il ouvre ne sait choisir que des fichiers :
   les dossiers (`src`, `supabase`...) ne partent pas. Il faut **glisser-déposer** depuis l'Explorateur Windows :

   1. Mettez côte à côte la page GitHub et l'Explorateur Windows ouvert **dans** le dossier `imen-lassoued` décompressé
      (on y voit `public`, `scripts`, `src`, `supabase`, `package.json` et `package-lock.json`).
   2. Cliquez dans l'Explorateur, faites Ctrl + A pour tout sélectionner, puis faites glisser la sélection sur la page GitHub et lâchez-la
      quand la zone devient bleue.
   3. Attendez que la liste ait fini de se charger : elle doit montrer des chemins comme `src/shared/ui-core.ts`. Cliquez sur **Commit changes**.

   Glissez bien le **contenu** du dossier, pas le dossier `imen-lassoued` lui-même : sinon tout se retrouve dans un sous-dossier et le site ne se construit pas.
   GitHub ignore les fichiers dont le nom commence par un point (`.github`, `.gitignore`...) : c'est normal, l'étape 6 crée le seul qui compte.
4. **Activer l'hébergement.** Dans le dépôt : **Settings** > **Pages** (menu de gauche) > **Build and deployment** > **Source** : choisissez **GitHub Actions**.
5. **Relier le site à la base de données.** **Settings** > **Secrets and variables** > **Actions** > onglet **Variables** > **New repository variable**.
   Créez ces deux variables avec les valeurs notées à la partie 1 :

   | Name | Value |
   |---|---|
   | `PUBLIC_SUPABASE_URL` | la Project URL |
   | `PUBLIC_SUPABASE_ANON_KEY` | la publishable key |

   Attention : onglet **Variables**, pas **Secrets**.
6. **Créer le fichier de mise en ligne.** Revenez sur la page principale du dépôt (onglet **Code**) > **Add file** > **Create new file**.
   - Nom du fichier : tapez `.github/workflows/deploy.yml` (chaque `/` crée un dossier, c'est voulu).
   - Contenu : ouvrez avec le Bloc-notes le fichier `deploy.yml` qui se trouve dans le dossier `imen-lassoued`, sous `.github` puis `workflows`,
     copiez tout (Ctrl + A puis Ctrl + C) et collez-le dans GitHub.
   - Cliquez sur **Commit changes...** puis encore sur **Commit changes**.
7. **Suivre la mise en ligne.** Ce dernier envoi lance la mise en ligne tout seul : onglet **Actions**, une ligne « Deploy » tourne (rond jaune).
   Au bout d'une à deux minutes, une coche verte apparaît : le site est en ligne.
   Plus tard, pour la relancer à la main : **Actions** > **Deploy** (menu de gauche) > **Run workflow** > **Run workflow**.

## Partie 3. Se connecter et publier

1. Ouvrez `https://IDENTIFIANT.github.io/imen-lassoued/admin/` et ajoutez-la aux favoris.
2. Connectez-vous avec l'adresse et le mot de passe de la partie 1, étape 5. Le tableau de bord est déjà rempli avec le contenu du site.
3. Relisez, corrigez ce que vous voulez, puis cliquez sur **Publier**.
4. Quand tout vous convient : **Réglages du site** > cochez « Autoriser Google et les autres moteurs de recherche à référencer le site » > **Publier**. D'ici là, la page demande aux moteurs de recherche de ne pas la référencer.

Pour vérifier que tout marche :

- [ ] la page s'ouvre sur un ordinateur et sur un téléphone ;
- [ ] changez un mot, cliquez sur **Publier**, actualisez la page publique (F5) : le mot a changé ;
- [ ] dans une fenêtre privée, `/admin/` demande un mot de passe ;
- [ ] « Mot de passe oublié ? » envoie bien un e-mail ;
- [ ] **Sauvegarde** > téléchargez une première sauvegarde.

Pour l'utilisation au quotidien, voir [GUIDE-ADMIN-FR.md](GUIDE-ADMIN-FR.md).

---

## Si ça bloque

| Ce que vous voyez | Que faire |
|---|---|
| « Deploy » est rouge à la ligne « Find the address of the site » | L'hébergement n'est pas activé : partie 2, étape 4, puis relancez « Deploy » (étape 7). |
| « Deploy » est rouge à la ligne « Build » | Une variable manque ou contient une faute (partie 2, étape 5), ou la base est en pause (ligne suivante). Le site déjà en ligne reste en place. |
| Le tableau de bord n'arrive pas à charger, mais la page publique marche | La base gratuite est en pause : supabase.com > le projet > **Restore** (une ou deux minutes, rien n'est perdu). |
| « Tableau de bord non relié » | Les deux variables manquent, ou « Deploy » n'a pas été relancé après les avoir ajoutées. |
| « Accès refusé » après la connexion | Le compte n'est pas encore administrateur : partie 1, étape 6. |
| « Mot de passe oublié » ouvre une mauvaise page | Vérifiez l'adresse de la partie 1, étape 7, avec son `/` final. |
| L'onglet **Actions** ne montre pas « Deploy » | Le fichier de l'étape 6 manque, ou son nom est mal tapé : il doit être exactement `.github/workflows/deploy.yml`. |
| Des dossiers manquent dans le dépôt après l'envoi | Ils ont été choisis avec « choose your files » au lieu d'être glissés : **Add file** > **Upload files**, glissez les dossiers manquants depuis l'Explorateur, puis **Commit changes**. |
| « Deploy » est rouge à la ligne « Run actions/setup-node » ou « Run npm ci » | Le fichier `package-lock.json` manque dans le dépôt : envoyez-le (**Add file** > **Upload files**). |
| La page s'affiche sans couleurs (texte seul) | Le dépôt a été renommé : relancez « Deploy ». |

## Bon à savoir

- **La base gratuite se met en pause** après 7 jours sans activité. Chaque visite compte, et GitHub la contacte deux fois par semaine.
  Si elle se met quand même en pause, la page publique reste en ligne et **Restore** la relance. Supabase prévient par e-mail avant.
- **Aucune sauvegarde automatique** dans la formule gratuite : **Sauvegarde** dans le tableau de bord après chaque grosse mise à jour.
- Si GitHub écrit que les tâches planifiées sont arrêtées (après 60 jours sans changement du code) : **Actions** > **Deploy** > **Enable workflow**. Le site reste en ligne.
- **Adresse plus courte (facultatif).** Pour avoir `https://IDENTIFIANT.github.io/` sans `imen-lassoued/` : **Settings** > **General** > renommez le dépôt
  en `IDENTIFIANT.github.io`, relancez « Deploy », puis remplacez les deux adresses de la partie 1, étape 7, par `https://IDENTIFIANT.github.io/admin/`.

Plus de détails (mots de passe, accès d'une autre personne, nom de domaine) : [DEPLOY_GUIDE.md](DEPLOY_GUIDE.md), en anglais.
