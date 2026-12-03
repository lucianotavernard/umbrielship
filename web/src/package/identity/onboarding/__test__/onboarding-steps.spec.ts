import { onboardingSteps, OnboardingUser } from '../onboarding-steps';

const user = (role: OnboardingUser['role'], isInternal: boolean, name = 'Camila Rocha'): OnboardingUser => ({
  name,
  role,
  organization: { name: 'Pescados Atlântico', isInternal },
});

const AREAS = ['Boas-vindas', 'Ordens de serviço e Agenda', 'Inspeções', 'Embarcações e Clientes', 'Equipe técnica'];

// The step table of `.specs/features/onboarding/plan.md`, copied from the plan, `-` where the Role
// has no such step. Step 1 is written for "Camila Rocha" in "Pescados Atlântico".
const welcome = (role: string) =>
  `Você está em Pescados Atlântico como ${role}. Veja em poucos passos onde fica cada parte do app e o que você faz em cada uma. O dia começa na Visão geral: as ordens em aberto, a agenda da semana e as equipes em campo.`;

const PLAN_TABLE: { step: number; title: string; icon: string; text: Record<OnboardingUser['role'], string> }[] = [
  {
    step: 1,
    title: 'Boas-vindas ao maréOS, Camila',
    icon: 'lucideLayoutDashboard',
    text: { administrator: welcome('Administrador'), operator: welcome('Operador'), inspector: welcome('Inspetor') },
  },
  {
    step: 2,
    title: 'Ordens de serviço e Agenda',
    icon: 'lucideClipboardList',
    text: {
      administrator:
        'Gerencie os serviços e acompanhe cada embarcação da sua frota. Crie ordens com os serviços a realizar, defina o responsável de cada serviço e acompanhe tudo na Agenda.',
      operator:
        'Gerencie os serviços e acompanhe cada embarcação da sua frota. Crie ordens com os serviços a realizar e acompanhe cada uma na Agenda.',
      inspector:
        'Gerencie os serviços e acompanhe cada embarcação da sua frota. Consulte as ordens e a Agenda para saber o que está em andamento e o que vem a seguir.',
    },
  },
  {
    step: 3,
    title: 'Inspeções',
    icon: 'lucideClipboardCheck',
    text: {
      administrator:
        'Crie roteiros, atribua ordens e acompanhe as inspeções de campo. Monte os modelos de inspeção e atribua cada um a uma ordem de serviço ou a um dos seus serviços.',
      operator:
        'Crie roteiros, atribua ordens e acompanhe as inspeções de campo. Consulte os modelos de inspeção e as atribuições de cada ordem.',
      inspector:
        'Crie roteiros, atribua ordens e acompanhe as inspeções de campo. Responda as inspeções atribuídas enquanto a ordem e o serviço estão em andamento e conclua cada uma como aprovada ou reprovada.',
    },
  },
  {
    step: 4,
    title: 'Embarcações e Clientes',
    icon: 'lucideShip',
    text: {
      administrator:
        'Gerencie os dados cadastrais da sua frota. Cadastre os clientes e as embarcações de cada um: toda ordem de serviço começa por uma embarcação.',
      operator:
        'Gerencie os dados cadastrais da sua frota. Cadastre os clientes e as embarcações de cada um: toda ordem de serviço começa por uma embarcação.',
      inspector: 'Gerencie os dados cadastrais da sua frota. Consulte os clientes, suas embarcações e os dados de contato.',
    },
  },
  {
    step: 5,
    title: 'Equipe técnica',
    icon: 'lucideUsers',
    text: {
      administrator:
        'Conheça os profissionais e organize as equipes da oficina. Cadastre os profissionais e as equipes que respondem pelos serviços.',
      operator:
        'Conheça os profissionais e organize as equipes da oficina. Consulte os profissionais e as equipes e veja quem está em serviço.',
      inspector:
        'Conheça os profissionais e organize as equipes da oficina. Consulte os profissionais e as equipes e veja quem está em serviço.',
    },
  },
  {
    step: 6,
    title: 'Organizações',
    icon: 'lucideBuilding2',
    text: {
      administrator:
        'Consulte as organizações e seus membros. Crie organizações, seus usuários e convites, e troque de organização pelo seletor da barra lateral.',
      operator: '-',
      inspector: '-',
    },
  },
];

describe('onboardingSteps', () => {
  it('onboarding C20 picks five steps, six for the internal administrator', () => {
    const names = (u: OnboardingUser) => onboardingSteps(u).map((step) => step.name);

    expect(names(user('administrator', false))).toEqual(AREAS);
    expect(names(user('administrator', true))).toEqual([...AREAS, 'Organizações']);
    expect(names(user('operator', true))).toEqual(AREAS);
    expect(names(user('inspector', false))).toEqual(AREAS);
    expect(names(user('inspector', true))).toEqual(AREAS);
  });

  it('onboarding C21 writes every step text of the plan for each role', () => {
    let cells = 0;
    for (const role of ['administrator', 'operator', 'inspector'] as const) {
      // The internal Organization: the only one where a Role could get step 6.
      const steps = onboardingSteps(user(role, true));
      for (const row of PLAN_TABLE) {
        cells += 1;
        const step = steps[row.step - 1];
        if (row.text[role] === '-') {
          expect(step, `${role} step ${row.step}`).toBeUndefined();
          continue;
        }
        expect(step.title, `${role} step ${row.step} title`).toBe(row.title);
        expect(step.icon, `${role} step ${row.step} icon`).toBe(row.icon);
        expect(`${step.description} ${step.detail}`, `${role} step ${row.step} text`).toBe(row.text[role]);
      }
    }
    expect(cells).toBe(18);
  });

  it('onboarding C22 fills the first name, the organization and the role label', () => {
    const [first] = onboardingSteps(user('inspector', false, 'Camila Rocha'));

    expect(first.title).toBe('Boas-vindas ao maréOS, Camila');
    expect(first.description.startsWith('Você está em Pescados Atlântico como Inspetor. ')).toBe(true);
    expect(onboardingSteps(user('operator', false, '  Ana Maria Souza '))[0].title).toBe('Boas-vindas ao maréOS, Ana');
    expect(onboardingSteps(user('administrator', false))[0].description).toContain('como Administrador.');
  });
});
