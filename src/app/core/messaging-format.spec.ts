import { avatarClassOf } from './messaging-format';

describe('avatarClassOf', () => {
  it('donne la teinte mauve au moniteur', () => {
    expect(avatarClassOf('COACH')).toBe('coach');
  });

  it("donne la teinte ambre à l'administration", () => {
    expect(avatarClassOf('ADMIN')).toBe('admin');
  });

  // Le membre est le cas courant : les teintes distinguent les rôles notables, pas la règle.
  // Sans ce troisième cas, un MEMBRE tombait dans la branche du moniteur et portait sa mauve
  // alors que le libellé disait « Membre » — texte juste, couleur fausse.
  it('laisse le membre en teinte neutre', () => {
    expect(avatarClassOf('MEMBER')).toBe('neutral');
  });
});
