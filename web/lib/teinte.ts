// Couleurs des dessins sur canvas en mode clair (US-80). Les scènes sont
// dessinées pour le fond graphite ; en mode clair, chaque gris neutre prend
// son équivalent sur fond clair (texte foncé, traits clairs, fonds clairs).
// Les couleurs des familles d'arômes et l'or ne changent pas.

const CLAIR: Record<string, string> = {
  // Fonds et surfaces
  '2b2d31': 'f4f4f2',
  '2a2c30': 'eef0f2',
  '34373c': 'e6e8eb',
  '35373d': 'e6e8eb',
  '36393e': 'e3e5e8',
  '3a3d42': 'dfe2e6',
  '3d4147': 'dcdfe3',
  // Traits discrets
  '4a4d55': 'c4c7cd',
  '50545c': 'c4c7cd',
  '51555d': 'c4c7cd',
  '575c65': 'b9bdc4',
  '60656f': '9da1a9',
  '6a6e77': '8b8f98',
  // Textes, du plus discret au plus lisible
  '9599a2': '646872',
  a8acb3: '5b5f68',
  b0b4bb: '545861',
  c2c5ca: '454850',
  d8dadd: '2c2f35',
  e0e1e4: '22252a',
  e6e7e9: '1d1f23',
  // Yeux et traits des agents (flacons)
  f4f5f6: '1d1f23',
  // Risque prix et alertes
  '432314': 'f8e1d9',
  eaac9a: 'a3402a',
  '433614': 'f7ecca',
};

// Composantes « r,g,b » des transparences neutres
const CLAIR_RVB: Record<string, string> = {
  '241,241,242': '27,29,33',
  '247,247,248': '27,29,33',
  '43,45,49': '244,244,242',
  '58,61,67': '200,203,208',
  '172,176,183': '90,94,102',
  '180,183,190': '90,94,102',
  '201,204,214': '90,94,102',
  '212,214,218': '90,94,102',
};

export function modeClair(): boolean {
  return (
    typeof document !== 'undefined' &&
    document.documentElement.dataset.theme === 'clair'
  );
}

// « #E0E1E4 » ou « rgba(241,241,242,.7) » -> l'équivalent du mode en cours
export function teinte(c: string): string {
  if (!modeClair()) return c;
  const hex = c.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const v = CLAIR[hex[1].toLowerCase()];
    return v ? `#${v}` : c;
  }
  const rgba = c.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(,.*)?\)$/);
  if (rgba) {
    const v = CLAIR_RVB[`${rgba[1]},${rgba[2]},${rgba[3]}`];
    return v ? `rgba(${v}${rgba[4] ?? ',1'})` : c;
  }
  return c;
}

// « 43,45,49 » -> les composantes du mode en cours
export function teinteRvb(rvb: string): string {
  return modeClair() ? (CLAIR_RVB[rvb.replace(/\s/g, '')] ?? rvb) : rvb;
}

// Texte doré : plus foncé en mode clair pour rester lisible
export function teinteOr(): string {
  return modeClair() ? '#8a6100' : '#FFC93C';
}
