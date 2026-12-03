// Les messages d'erreur de l'API sont écrits en français ; en anglais,
// l'interface les affiche traduits (US-79). Un message inconnu reste tel quel.
const ANGLAIS: Record<string, string> = {
  'API injoignable': 'The API cannot be reached',
  'Analyse introuvable': 'Analysis not found',
  'Base de données injoignable': 'The database cannot be reached',
  'Cette équipe est déjà dans le plan.': 'This team is already in the plan.',
  'Connexion requise': 'Sign-in required',
  'E-mail ou mot de passe incorrect.': 'Incorrect e-mail or password.',
  'Mot de passe actuel incorrect.': 'Current password is incorrect.',
  'Tendance inconnue': 'Unknown trend',
  'Tendance introuvable': 'Trend not found',
  'Tendance à comparer introuvable': 'Trend to compare not found',
  'Verdict déjà décidé': 'Verdict already decided',
  'Équipe inconnue': 'Unknown team',
  "Ce pôle n'est pas dans le plan.": 'This team is not in the plan.',
  'Données du service Data indisponibles': 'Data service figures unavailable',
  "Validez d'abord le verdict pour ouvrir le plan d'action.":
    'Validate the verdict first to open the action plan.',
  'Analyse en cours : verdict pas encore proposé':
    'Analysis in progress: no verdict proposed yet',
  'Choisissez un verdict différent de celui proposé, ou validez-le':
    'Choose a verdict different from the proposed one, or validate it',
  'Un compte existe déjà avec cet e-mail : connectez-vous.':
    'An account already exists with this e-mail: sign in.',
  'Les deux saisies du nouveau mot de passe diffèrent.':
    'The two entries of the new password differ.',
};

export function messageErreur(message: string, langue: string): string {
  return langue.startsWith('fr') ? message : (ANGLAIS[message] ?? message);
}
