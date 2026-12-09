import { describe, expect, it } from 'vitest';
import { cleLisible, cleValide, lienGardien, message, normaliserCle, signer } from './gardien.ts';

describe('le lien vers l’appli gardienne', () => {
  it('signe comme le gardien (même vecteur de test que GardienTest.kt)', async () => {
    expect(message('2026-12-09')).toBe('jeu_edu|seance|2026-12-09');
    expect(await signer('ABCDEFGHJKLMNPQR', '2026-12-09')).toBe('dabc646ddac7e776');
  });

  it('change de signature chaque jour', async () => {
    expect(await signer('ABCDEFGHJKLMNPQR', '2026-12-10')).not.toBe(await signer('ABCDEFGHJKLMNPQR', '2026-12-09'));
  });

  it('accepte le code tapé avec des tirets, des espaces ou en minuscules', () => {
    expect(normaliserCle('abcd-efgh jklm-npqr')).toBe('ABCDEFGHJKLMNPQR');
    expect(cleValide(normaliserCle('abcd-efgh jklm-npqr'))).toBe(true);
    expect(cleValide('ABCD')).toBe(false);
    expect(cleValide('ABCDEFGHJKLMNPQ0')).toBe(false);
    expect(cleLisible('ABCDEFGHJKLMNPQR')).toBe('ABCD-EFGH-JKLM-NPQR');
  });

  it('ouvre le gardien sans repli vers le Play Store', () => {
    const l = lienGardien('2026-12-09', 'dabc646ddac7e776');
    expect(l).toBe('intent://seance?jour=2026-12-09&sig=dabc646ddac7e776#Intent;scheme=jeu-edu-gardien;end');
    expect(l).not.toContain('package=');
    expect(l).not.toContain('fallback');
  });
});
