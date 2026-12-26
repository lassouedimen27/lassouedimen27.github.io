// Home (status, shortcuts, things left to complete) and Help.
import { SECTION_TYPES } from '../../lib/defaults';
import { config } from '../api';
import { useEditor } from '../store';
import { Btn, Card, Icon, formatDateTime } from '../../shared/admin-ui';

export function HomePanel() {
  const { content, publishedAt, hasUnpublished, publishNow, go, published } = useEditor();
  const first = content.profile.name.split(/\s+/)[0] || '';
  const idx = (type: string) => content.sections.findIndex((s) => s.type === type);
  const contact = content.sections.find((s) => s.type === 'contact');
  const todo = [
    !content.profile.photo && { text: 'Ajouter une photo (sinon un monogramme est affiché)', view: 'profil' },
    !content.profile.cv && { text: 'Ajouter le CV en PDF (bouton « Télécharger le CV »)', view: 'profil' },
    !content.profile.links.length && { text: 'Ajouter des liens : ORCID, Google Scholar, ResearchGate…', view: 'profil' },
    contact?.showForm && !content.settings.formKey && { text: 'Activer le formulaire de contact (clé Web3Forms)', view: 'reglages' },
    !content.settings.allowIndexing && { text: 'Quand le site est prêt : autoriser les moteurs de recherche', view: 'reglages' },
  ].filter(Boolean) as { text: string; view: string }[];

  const shortcuts = [
    { label: 'Modifier le profil', view: 'profil', icon: 'user' },
    ...(['publications', 'research', 'teaching'] as const)
      .map((t) => ({ t, i: idx(t) }))
      .filter((x) => x.i > -1)
      .map((x) => ({ label: content.sections[x.i].title || SECTION_TYPES[x.t].label, view: `section/${x.i}`, icon: 'list' })),
    { label: 'Changer les couleurs', view: 'apparence', icon: 'palette' },
    { label: 'Réorganiser les sections', view: 'sections', icon: 'list' },
  ];

  return (
    <div class="stack">
      <Card title={`Bonjour${first ? ` ${first}` : ''} !`}>
        <p class="lead">
          Tout ce que vous modifiez ici est <b>enregistré automatiquement</b> comme brouillon et visible dans l’<b>aperçu</b>. Les visiteurs ne voient les changements qu’après avoir cliqué sur <b>Publier</b>.
        </p>
        <div class="status-row">
          <div class={`status ${hasUnpublished ? 'status-warn' : 'status-ok'}`}>
            <Icon name={hasUnpublished ? 'alert' : 'check'} />
            <div>
              <strong>{hasUnpublished ? 'Modifications non publiées' : 'Le site est à jour'}</strong>
              <small>{published ? `Dernière publication : ${formatDateTime(publishedAt)}` : 'Pas encore publié depuis le tableau de bord'}</small>
            </div>
          </div>
          <div class="status-actions">
            {hasUnpublished && (
              <Btn variant="primary" icon="send" onClick={publishNow}>
                Publier
              </Btn>
            )}
            <a class="b b-ghost" href={new URL(config.base, location.origin).href} target="_blank" rel="noopener">
              <Icon name="external" />
              <span>Voir le site</span>
            </a>
          </div>
        </div>
      </Card>

      <Card title="Raccourcis">
        <div class="shortcuts">
          {shortcuts.map((s) => (
            <button type="button" class="shortcut" onClick={() => go(s.view)}>
              <Icon name={s.icon} />
              {s.label}
            </button>
          ))}
        </div>
      </Card>

      {todo.length > 0 && (
        <Card title="À compléter">
          <ul class="todo">
            {todo.map((t) => (
              <li>
                <button type="button" class="link-btn" onClick={() => go(t.view)}>
                  {t.text} →
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

export function HelpPanel() {
  return (
    <div class="stack help">
      <Card title="Le principe">
        <ol>
          <li>Modifiez ce que vous voulez dans le menu de gauche. Chaque changement est enregistré tout seul (indication en haut : « Brouillon enregistré »).</li>
          <li>
            Vérifiez le résultat dans l’<b>Aperçu</b> (bouton en haut). Les icônes ordinateur / tablette / téléphone montrent la page sur chaque écran.
          </li>
          <li>
            Cliquez sur <b>Publier</b> : la page publique est mise à jour en quelques secondes. Rien d’autre à faire.
          </li>
        </ol>
      </Card>
      <Card title="Questions fréquentes">
        <dl class="faq">
          <dt>J’ai fait une erreur.</dt>
          <dd>
            La flèche <Icon name="undo" size={14} /> en haut annule la dernière modification (aussi : Ctrl + Z hors d’un champ de texte). Avant de publier, « Annuler les modifications » revient à la version en ligne. Après publication,
            « Historique » permet de reprendre une version précédente.
          </dd>
          <dt>Comment cacher quelque chose sans le supprimer ?</dt>
          <dd>Cliquez sur l’œil à côté de l’élément ou de la section. Il reste dans le tableau de bord, mais n’apparaît plus sur le site.</dd>
          <dt>Comment changer l’ordre ?</dt>
          <dd>Glissez l’élément par la poignée (six points), ou utilisez les flèches haut / bas.</dd>
          <dt>Comment mettre du gras ou un lien ?</dt>
          <dd>Sélectionnez le texte puis cliquez sur G (gras), I (italique) ou le maillon (lien) au-dessus du champ.</dd>
          <dt>Comment ajouter une publication ?</dt>
          <dd>Sections de la page → Publications → « Ajouter une publication » en bas de la liste. La catégorie choisie la range automatiquement.</dd>
          <dt>Comment remplacer ma photo ?</dt>
          <dd>Profil et en-tête → Photo → « Remplacer ». L’image est réduite et optimisée automatiquement.</dd>
          <dt>Le site affiche encore l’ancienne version.</dt>
          <dd>Vérifiez que vous avez cliqué sur « Publier », puis rechargez la page du site (F5). La mise à jour est immédiate.</dd>
          <dt>J’ai oublié mon mot de passe.</dt>
          <dd>Sur la page de connexion, « Mot de passe oublié ? » envoie un lien par e-mail (si l’envoi d’e-mails est configuré). Sinon, la personne qui gère le compte Supabase peut définir un nouveau mot de passe.</dd>
        </dl>
      </Card>
      <Card title="Bon à savoir">
        <ul>
          <li>Pensez à télécharger une sauvegarde de temps en temps (menu Sauvegarde).</li>
          <li>Les images envoyées sont publiques dès leur envoi (même avant publication) pour qui connaît leur adresse exacte.</li>
          <li>Sur l’offre gratuite, la base de données se met en pause après 7 jours sans aucune visite ; le site reste visible (dernière version intégrée) et il suffit de la relancer sur supabase.com.</li>
        </ul>
      </Card>
    </div>
  );
}
