# Putting the site online, for free

This folder contains the whole site: the public page and its dashboard (`/admin/`). At the end of this guide, both are online under **your own accounts**.
No payment card is needed and no programming: you copy two values from one website to another.

Allow about 45 minutes, once. Afterwards, everything is edited in the dashboard: see [GUIDE-ADMIN-FR.md](GUIDE-ADMIN-FR.md) (in French).

| Service | What it does here | Price |
|---|---|---|
| [GitHub](https://github.com) | keeps the code, builds the site and hosts it (GitHub Pages) | free |
| [Supabase](https://supabase.com) | keeps your content, images, and dashboard account | free |
| [Web3Forms](https://web3forms.com) | optional: sends you the messages of the contact form | free |

**Words in CAPITALS are to be replaced.** `YOUR-LOGIN` is your GitHub user name. Your site will be at `https://YOUR-LOGIN.github.io/imen-lassoued/`.

- [Step 1. Put the code on GitHub](#step-1-put-the-code-on-github)
- [Step 2. Switch hosting on](#step-2-switch-hosting-on)
- [Step 3. Create the database and your account](#step-3-create-the-database-and-your-account)
- [Step 4. Connect the site to the database](#step-4-connect-the-site-to-the-database)
- [Step 5. Sign in and publish](#step-5-sign-in-and-publish)
- [E-mail](#e-mail) · [Passwords](#passwords) · [Settings](#settings-environment-variables) · [If something goes wrong](#if-something-goes-wrong) · [Limits of the free plans](#limits-of-the-free-plans) · [Going further](#going-further)

---

## Step 1. Put the code on GitHub

1. Create a free account on [github.com](https://github.com/signup) with your own e-mail address.
   Then switch on two-factor authentication (*Settings → Password and authentication*) and keep the recovery codes somewhere safe.
2. Unzip the file you received. You get a folder named `imen-lassoued`.
   Put it where you keep your documents: it is your copy of the code.

Then choose **one** of these two ways.

### Way A: with GitHub Desktop (no command line)

1. Install [GitHub Desktop](https://desktop.github.com) and sign in with your GitHub account.
2. **File → Add local repository…** → choose the `imen-lassoued` folder.
   It says that this is not a Git repository: click **create a repository**, keep the name `imen-lassoued`, change nothing else → **Create repository**.
3. Click **Publish repository**. **Untick "Keep this code private"** → **Publish repository**.

### Way B: with Git

1. On GitHub: **+** → **New repository**. Name: `imen-lassoued`. **Public**. Tick nothing else → **Create repository**.
2. In a terminal opened in the `imen-lassoued` folder, one line at a time:

   ```
   git init -b main
   git add -A
   git commit -m "My portfolio"
   git remote add origin https://github.com/YOUR-LOGIN/imen-lassoued.git
   git push -u origin main
   ```

   If Git asks who you are, run these two lines first. The address is visible in the public history of the code: GitHub gives you a private one
   to use instead (*Settings → Emails → Keep my email addresses private*).

   ```
   git config user.name "YOUR NAME"
   git config user.email "YOUR-ADDRESS"
   ```

> **Why public?** GitHub hosts sites for free only from public repositories. The code contains no password and no private data,
> and your drafts are not in it: they stay in your database.

## Step 2. Switch hosting on

1. On GitHub, open your `imen-lassoued` repository → **Settings** → **Pages** (left menu) → **Source**: choose **GitHub Actions**.
2. Open the **Actions** tab. A first run called "Deploy" has probably failed (red cross): normal, hosting was not on yet.
   Click **Deploy** in the left menu → **Run workflow** → **Run workflow**.
3. After a minute or two, the run turns green. Your site is online at `https://YOUR-LOGIN.github.io/imen-lassoued/`, with the content taken from your CV.

The dashboard says "Tableau de bord non relié" for now. The next two steps connect it.

## Step 3. Create the database and your account

1. On [supabase.com](https://supabase.com/dashboard), create a free account **with the e-mail address you will also use for the dashboard**.
   This is what makes "forgotten password" work without any other setting (see [E-mail](#e-mail)).
2. **New project**. Name: `imen-lassoued`. Region: **Central EU (Frankfurt)**, the closest to Tunisia.
   Click *Generate a password*, and save it in a password manager. The site never needs it.
3. **Create the tables and the security rules.** Open **SQL Editor** (left menu) → **New query**. Open the file
   [`supabase/migrations/20261218000000_portfolio.sql`](supabase/migrations/20261218000000_portfolio.sql) with Notepad, copy **everything**, paste it, then **Run**.
   Supabase may warn about a "destructive operation": the file replaces its own rules, so it is safe to confirm, and to run again.
4. **Close public registration.** **Authentication → Sign In / Providers** → switch **off** "Allow new users to sign up" → **Save**.
5. **Create your account.** **Authentication → Users → Add user → Create new user**: your e-mail address, a long password you use nowhere else,
   "Auto Confirm User" ticked.
6. **Make it the administrator.** Back in the **SQL Editor**, a new query, with your address:

   ```sql
   select public.add_admin('YOUR-ADDRESS');
   ```

7. **Tell Supabase where the dashboard is.** **Authentication → URL Configuration**: put this address in *Site URL*, then also in
   *Redirect URLs* (**Add URL**). Do not forget the final `/`:

   ```
   https://YOUR-LOGIN.github.io/imen-lassoued/admin/
   ```

## Step 4. Connect the site to the database

1. In Supabase, open your project and click **Connect** (top of the page). You need two values:
   - the **Project URL**, like `https://abcdefghijklmnop.supabase.co`
   - the **publishable key**, which starts with `sb_publishable_`
2. On GitHub: your repository → **Settings → Secrets and variables → Actions** → tab **Variables** → **New repository variable**. Create these two:

   | Name | Value |
   |---|---|
   | `PUBLIC_SUPABASE_URL` | the Project URL |
   | `PUBLIC_SUPABASE_ANON_KEY` | the publishable key |

3. **Actions → Deploy → Run workflow**, and wait for the green tick.

> These two values are public by design: they are sent to every visitor's browser, and the rules installed in step 3 protect your content.
> **Never** use a key that starts with `sb_secret_` or is called `service_role`. The site refuses to build if it finds one.

## Step 5. Sign in and publish

1. Open `https://YOUR-LOGIN.github.io/imen-lassoued/admin/`, add it to your bookmarks, and sign in. The dashboard is already filled with the content of your CV.
2. Read it through, correct what you want, then click **Publier**.

Check that everything works:

- [ ] The page opens on a computer and on a phone.
- [ ] Change one word, click **Publier**, refresh the public page: the word has changed.
- [ ] Send a photo in *Profil et en-tête*, publish, look at it on the page.
- [ ] In a private window, `/admin/` asks for a password.
- [ ] "Mot de passe oublié ?" sends you an e-mail.
- [ ] *Sauvegarde* → download a first backup.

When you are happy with the content: *Réglages du site* → "Autoriser Google…" → **Publier**. Until then, the page asks search engines not to list it.

---

## E-mail

Three different things, all optional except the first:

| What | Where it is set |
|---|---|
| **The address you sign in with** | Supabase → Authentication → Users (step 3) |
| **The address shown on the page** | dashboard → *Profil et en-tête* → Adresse e-mail de contact |
| **Where the contact form sends messages** | dashboard → *Réglages du site* → Formulaire de contact |

**Contact form.** Without a key, the page shows a button that opens the visitor's own e-mail program. To get a real form: on
[web3forms.com](https://web3forms.com), enter your address, receive an *access key* by e-mail, paste it in the dashboard, then **Publier**.
Messages go to the address that asked for the key.

**"Forgotten password" e-mails.** Supabase sends them by itself, but only to people who belong to your Supabase account, two per hour. If you sign in to the
dashboard with the same address as your Supabase account, there is nothing to do. For any other address, add a free e-mail service in
*Authentication → Emails → SMTP Settings*.

## Passwords

- **You know it and want to change it**: dashboard → *Mon compte*.
- **Forgotten**: "Mot de passe oublié ?" on the sign-in page.
- **No e-mail arrives**: in the Supabase SQL Editor, set a temporary password, sign in, then change it at once in *Mon compte*:

  ```sql
  update auth.users
  set encrypted_password = extensions.crypt('A-TEMPORARY-PASSWORD', extensions.gen_salt('bf'))
  where email = 'YOUR-ADDRESS';
  ```

- **Give someone else access, or take it away**: create their account as in step 3.5, then:

  ```sql
  select public.add_admin('their-address@example.com');
  select public.remove_admin('their-address@example.com');
  ```

## Settings (environment variables)

There are no others. On GitHub, only the first two are needed, as *variables*. On your own computer, copy `.env.example`, name the copy `.env` and fill it in;
Git ignores that file.

| Variable | Needed for | Value |
|---|---|---|
| `PUBLIC_SUPABASE_URL` | dashboard and live content | Supabase → Connect → Project URL |
| `PUBLIC_SUPABASE_ANON_KEY` | dashboard and live content | Supabase → Connect → publishable key |
| `SITE_URL` | building elsewhere than on GitHub | full address of the site; GitHub finds it by itself |
| `DEPLOY_REPO` | `npm run deploy` from a computer | address of the GitHub repository |

## If something goes wrong

| What you see | What to do |
|---|---|
| "Deploy" is red, on the line "Find the address of the site" | Hosting is not switched on: step 2, point 1, then run it again. |
| "Deploy" is red, on the line "Build" | Click it and read the last lines. Either a variable is missing or mistyped (step 4), or the database is paused (next line). The site already online stays as it is. |
| The dashboard cannot load the content, but the public page works | The free database is paused: supabase.com → your project → **Restore**, one or two minutes. Nothing is lost. |
| "Tableau de bord non relié" | The two variables are missing, or "Deploy" was not run after adding them (step 4). |
| "Accès refusé" after signing in | Your account is not the administrator yet: step 3, point 6. |
| "Forgotten password" opens the wrong page | Check the address in step 3, point 7, with its final `/`. |
| A change is not visible | Did you click **Publier**? Then refresh the page (F5). |
| A shared link shows an old title or picture | **Actions → Deploy → Run workflow**, then share it again. Social networks keep a copy for a while. |
| The page is unstyled (text only, no colours) | The repository was renamed: run "Deploy" again. |

## Limits of the free plans

Read on supabase.com and docs.github.com in December 2026; they can change.

| Service | Limit | What it means for you |
|---|---|---|
| Supabase | **paused after 7 days with little activity** | Each visit counts as activity, and GitHub contacts the database twice a week. If it is paused anyway, the public page stays online, and **Restore** starts the database again (possible for one year). Supabase writes to you first. |
| Supabase | **no automatic backup** | Dashboard → *Sauvegarde* after each big update: one `.zip` with everything in it. |
| Supabase | 500 MB of data, 1 GB of files, 5 GB of traffic per month | Far more than a portfolio needs: a photo is about 0.1 MB. |
| Supabase | 2 active projects per account | This site uses one. |
| GitHub | scheduled runs stop after 60 days without a change in the code | GitHub writes to you: **Actions → Deploy → Enable workflow**. Your site stays online. |
| GitHub Pages | 1 GB per site, about 100 GB of traffic per month | The site weighs a few MB. |

## Going further

**A domain name of your own** (the only thing that costs money). Buy it in your name, add the DNS records given in
[GitHub's documentation](https://docs.github.com/pages/configuring-a-custom-domain-for-your-github-pages-site), then *Settings → Pages → Custom domain*,
and **Enforce HTTPS** once it is available. Run "Deploy" again, and change the two addresses of step 3, point 7.

**The site on your computer.** Install [Node.js](https://nodejs.org) 22 or newer; in the folder, run `npm install`, then `npm run dev`, and open
`http://localhost:4322/imen-lassoued/`. To try the dashboard without touching the real site, see [README.md](README.md).

**Changing the code.** Send the change to GitHub (GitHub Desktop: *Commit*, then *Push*): the site is rebuilt by itself.

**Another host** (Cloudflare Pages, Netlify…). Build command `npm run build`, folder `dist`, and the variables `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY` and
`SITE_URL`. Not tested with this site.

**Starting again after a disaster.** Steps 1 to 5 with new accounts, then dashboard → *Sauvegarde* → *Importer une sauvegarde* → your latest `.zip` → **Publier**.
