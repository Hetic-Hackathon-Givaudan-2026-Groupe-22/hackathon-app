import { COMPTE_DEMO, estCompteDemo } from './compte-demo.js';

describe('estCompteDemo', () => {
  it('reconnaît l’e-mail du compte de démonstration, majuscules comprises', () => {
    expect(estCompteDemo(COMPTE_DEMO.email)).toBe(true);
    expect(estCompteDemo(COMPTE_DEMO.email.toUpperCase())).toBe(true);
  });

  it('ignore les autres comptes', () => {
    expect(estCompteDemo('camille@exemple.test')).toBe(false);
  });
});
