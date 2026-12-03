import { avatarClassOf } from './messaging-format';

describe('avatarClassOf', () => {
  it('donne la teinte mauve au moniteur', () => {
    expect(avatarClassOf('COACH')).toBe('coach');
  });

  it("donne la teinte ambre à l'administration", () => {
    expect(avatarClassOf('ADMIN')).toBe('admin');
  });

  // Il socio resta con il colore neutro: i colori servono a distinguere coach e amministrazione.
  it('laisse le membre en teinte neutre', () => {
    expect(avatarClassOf('MEMBER')).toBe('neutral');
  });
});
