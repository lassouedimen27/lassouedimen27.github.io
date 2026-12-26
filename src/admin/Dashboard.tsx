// Entry point of /admin: sign-in, password recovery, administrator check, then the editor.
import { useEffect, useState } from 'preact/hooks';
import * as api from './api';
import { Editor } from './Editor';
import { AppProvider, Btn, TextInput, useApp } from '../shared/admin-ui';

type Phase = 'starting' | 'signed-out' | 'recovery' | 'not-admin' | 'ready' | 'unconfigured';

export default function Dashboard({ config }: { config: api.AdminConfig }) {
  return (
    <AppProvider>
      <Root config={config} />
    </AppProvider>
  );
}

function Root({ config }: { config: api.AdminConfig }) {
  const [phase, setPhase] = useState<Phase>('starting');
  const [email, setEmail] = useState('');

  useEffect(() => {
    if (!config.supabaseUrl || !config.anonKey) return setPhase('unconfigured');
    const sb = api.init(config);
    const check = async () => {
      const session = await api.getSession();
      if (!session) return setPhase('signed-out');
      setEmail(session.user.email ?? '');
      try {
        setPhase((await api.isAdmin()) ? 'ready' : 'not-admin');
      } catch {
        setPhase('signed-out');
      }
    };
    const { data } = sb.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setPhase('recovery');
      else if (event === 'SIGNED_OUT') setPhase('signed-out');
    });
    if (/type=recovery/.test(location.hash)) setPhase('recovery');
    else check();
    return () => data.subscription.unsubscribe();
  }, []);

  const afterSignIn = async () => {
    const session = await api.getSession();
    setEmail(session?.user.email ?? '');
    setPhase((await api.isAdmin()) ? 'ready' : 'not-admin');
  };
  const signOut = async () => {
    await api.signOut();
    setPhase('signed-out');
  };

  switch (phase) {
    case 'starting':
      return <p class="center-screen muted">Chargement…</p>;
    case 'unconfigured':
      return (
        <Screen title="Tableau de bord non relié">
          <p>Ce site n’est pas encore relié à sa base de données. Ajoutez les deux variables <code>PUBLIC_SUPABASE_URL</code> et <code>PUBLIC_SUPABASE_ANON_KEY</code> sur GitHub, puis relancez « Deploy » (DEPLOY_GUIDE.md, étapes 3 et 4).</p>
        </Screen>
      );
    case 'signed-out':
      return <Login onDone={afterSignIn} />;
    case 'recovery':
      return <NewPassword onDone={afterSignIn} />;
    case 'not-admin':
      return (
        <Screen title="Accès refusé">
          <p>
            Le compte <b>{email}</b> n’est pas administrateur de ce site.
          </p>
          <Btn onClick={signOut}>Se déconnecter</Btn>
        </Screen>
      );
    case 'ready':
      return <Editor email={email} onSignOut={signOut} />;
  }
}

function Screen({ title, children }: { title: string; children: any }) {
  return (
    <main class="center-screen">
      <div class="card narrow login">
        <h1>{title}</h1>
        {children}
      </div>
    </main>
  );
}

function Login({ onDone }: { onDone: () => void }) {
  const { toast } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);

  const submit = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (forgot) {
        await api.sendPasswordReset(email);
        toast('Si cette adresse correspond à un compte, un lien de réinitialisation vient d’être envoyé.', 'info');
        setForgot(false);
      } else {
        await api.signIn(email, password);
        await onDone();
      }
    } catch (err: any) {
      setError(/invalid login/i.test(err.message) ? 'Adresse e-mail ou mot de passe incorrect.' : err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title={forgot ? 'Mot de passe oublié' : 'Connexion'}>
      <p class="muted">{forgot ? 'Indiquez l’adresse e-mail du compte : un lien pour choisir un nouveau mot de passe vous sera envoyé.' : 'Tableau de bord du site — accès réservé.'}</p>
      <form class="stack-sm" onSubmit={submit}>
        <TextInput label="Adresse e-mail" type="email" value={email} onChange={setEmail} autoComplete="username" required />
        {!forgot && <TextInput label="Mot de passe" type="password" value={password} onChange={setPassword} autoComplete="current-password" required />}
        {error && (
          <p class="err" role="alert">
            {error}
          </p>
        )}
        <Btn type="submit" variant="primary" disabled={busy}>
          {busy ? 'Un instant…' : forgot ? 'Envoyer le lien' : 'Se connecter'}
        </Btn>
        <button type="button" class="link-btn" onClick={() => setForgot(!forgot)}>
          {forgot ? '← Retour à la connexion' : 'Mot de passe oublié ?'}
        </button>
      </form>
    </Screen>
  );
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const { toast } = useApp();
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const submit = async (e: Event) => {
    e.preventDefault();
    if (next.length < 10) return setError('Au moins 10 caractères.');
    if (next !== again) return setError('Les deux mots de passe ne sont pas identiques.');
    try {
      await api.setNewPassword(next);
      history.replaceState(null, '', location.pathname);
      toast('Nouveau mot de passe enregistré.');
      onDone();
    } catch (err: any) {
      setError(err.message);
    }
  };
  return (
    <Screen title="Choisir un nouveau mot de passe">
      <form class="stack-sm" onSubmit={submit}>
        <TextInput label="Nouveau mot de passe" type="password" value={next} onChange={setNext} autoComplete="new-password" hint="Au moins 10 caractères." required />
        <TextInput label="Nouveau mot de passe (à nouveau)" type="password" value={again} onChange={setAgain} autoComplete="new-password" required />
        {error && (
          <p class="err" role="alert">
            {error}
          </p>
        )}
        <Btn type="submit" variant="primary">
          Enregistrer
        </Btn>
      </form>
    </Screen>
  );
}
