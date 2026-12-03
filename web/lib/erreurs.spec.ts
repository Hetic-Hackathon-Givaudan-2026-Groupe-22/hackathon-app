import { describe, expect, it } from 'vitest';
import { messageErreur } from './erreurs';

describe('messageErreur (US-79)', () => {
  it('traduit les erreurs connues de l’API en anglais', () => {
    expect(
      messageErreur(
        "Validez d'abord le verdict pour ouvrir le plan d'action.",
        'en',
      ),
    ).toBe('Validate the verdict first to open the action plan.');
  });

  it('garde le français, et un message inconnu tel quel', () => {
    expect(messageErreur('Tendance inconnue', 'fr')).toBe('Tendance inconnue');
    expect(messageErreur('Autre chose', 'en')).toBe('Autre chose');
  });
});
