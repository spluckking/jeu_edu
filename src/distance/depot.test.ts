import { describe, expect, it } from 'vitest';
import { Conflit, depotPrive } from './depot.ts';

const reponse = (status: number, corps: unknown): Response => new Response(JSON.stringify(corps), { status });

describe('le dépôt privé vu du téléphone', () => {
  const acces = { depot: 'moi/reve', cle: 'k' };

  it('lit un fichier JSON et sa version', async () => {
    const d = depotPrive(acces, async (url) => {
      expect(url).toBe('https://api.github.com/repos/moi/reve/contents/dictee/corrections.json');
      return reponse(200, { sha: 's1', content: btoa('{"a":1}') });
    });
    expect(await d.lire('dictee/corrections.json')).toEqual({ contenu: { a: 1 }, sha: 's1' });
  });

  it('un fichier absent, une clé refusée, un fichier changé entre-temps', async () => {
    expect(await depotPrive(acces, async () => reponse(404, {})).lire('x.json')).toBeNull();
    expect(await depotPrive(acces, async () => reponse(404, {})).lister('dictee/ecritures')).toEqual([]);
    await expect(depotPrive(acces, async () => reponse(401, {})).lire('x.json')).rejects.toThrow('clé est refusée');
    await expect(depotPrive(acces, async () => reponse(409, {})).ecrire('x.json', {}, 'vieux', 'm')).rejects.toBeInstanceOf(Conflit);
  });

  it('écrit avec la version lue, et rend la nouvelle', async () => {
    let corps: { sha?: string; content?: string } = {};
    const d = depotPrive(acces, async (_url, init) => {
      corps = JSON.parse(String(init?.body)) as typeof corps;
      return reponse(200, { content: { sha: 's2' } });
    });
    expect(await d.ecrire('x.json', { a: 'é' }, 's1', 'm')).toBe('s2');
    expect(corps.sha).toBe('s1');
    expect(new TextDecoder().decode(Uint8Array.from(atob(corps.content!), (c) => c.charCodeAt(0)))).toBe('{\n  "a": "é"\n}\n');
  });
});
