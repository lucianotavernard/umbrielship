import { firstName } from '../../analytics/dashboard/dashboard-summary';
import type { Role } from '../user/user.service';
import { roleLabels } from '../user/user.service';

/** What the steps need from `GET /me`. */
export type OnboardingUser = {
  name: string;
  role: Role;
  organization: { name: string; isInternal: boolean };
};

export type OnboardingStep = {
  /** The step's name in the order of `.specs/features/onboarding/plan.md` (AC 20). */
  name: string;
  /** What the dialog shows as its heading: the name, or the greeting on step 1. */
  title: string;
  /** The icon the step's area has in the sidebar. */
  icon: string;
  /** The page header's description (step 1: where the User is and what comes next). */
  description: string;
  /** What the User's Role does in the area. */
  detail: string;
};

type StepCopy = {
  name: string;
  icon: string;
  description: string;
  detail: Record<Role, string>;
};

// The step table of the plan, approved word for word (Assumptions, "Step titles and texts").
const AREAS: StepCopy[] = [
  {
    name: 'Ordens de serviço e Agenda',
    icon: 'lucideClipboardList',
    description: 'Gerencie os serviços e acompanhe cada embarcação da sua frota.',
    detail: {
      administrator:
        'Crie ordens com os serviços a realizar, defina o responsável de cada serviço e acompanhe tudo na Agenda.',
      operator: 'Crie ordens com os serviços a realizar e acompanhe cada uma na Agenda.',
      inspector: 'Consulte as ordens e a Agenda para saber o que está em andamento e o que vem a seguir.',
    },
  },
  {
    name: 'Inspeções',
    icon: 'lucideClipboardCheck',
    description: 'Crie roteiros, atribua ordens e acompanhe as inspeções de campo.',
    detail: {
      administrator: 'Monte os modelos de inspeção e atribua cada um a uma ordem de serviço ou a um dos seus serviços.',
      operator: 'Consulte os modelos de inspeção e as atribuições de cada ordem.',
      inspector:
        'Responda as inspeções atribuídas enquanto a ordem e o serviço estão em andamento e conclua cada uma como aprovada ou reprovada.',
    },
  },
  {
    name: 'Embarcações e Clientes',
    icon: 'lucideShip',
    description: 'Gerencie os dados cadastrais da sua frota.',
    detail: {
      administrator: 'Cadastre os clientes e as embarcações de cada um: toda ordem de serviço começa por uma embarcação.',
      operator: 'Cadastre os clientes e as embarcações de cada um: toda ordem de serviço começa por uma embarcação.',
      inspector: 'Consulte os clientes, suas embarcações e os dados de contato.',
    },
  },
  {
    name: 'Equipe técnica',
    icon: 'lucideUsers',
    description: 'Conheça os profissionais e organize as equipes da oficina.',
    detail: {
      administrator: 'Cadastre os profissionais e as equipes que respondem pelos serviços.',
      operator: 'Consulte os profissionais e as equipes e veja quem está em serviço.',
      inspector: 'Consulte os profissionais e as equipes e veja quem está em serviço.',
    },
  },
];

// Only the internal Administrator manages Organizations, so only it gets this step.
const ORGANIZATIONS: StepCopy = {
  name: 'Organizações',
  icon: 'lucideBuilding2',
  description: 'Consulte as organizações e seus membros.',
  detail: {
    administrator:
      'Crie organizações, seus usuários e convites, e troque de organização pelo seletor da barra lateral.',
    operator: '',
    inspector: '',
  },
};

/**
 * The onboarding's steps for the active Membership (AD-132): the same areas for every Role, each
 * saying what that Role does there, and "Organizações" for the internal Administrator.
 */
export function onboardingSteps(user: OnboardingUser): OnboardingStep[] {
  const welcome: OnboardingStep = {
    name: 'Boas-vindas',
    title: `Boas-vindas ao maréOS, ${firstName(user.name)}`,
    icon: 'lucideLayoutDashboard',
    description: `Você está em ${user.organization.name} como ${roleLabels[user.role]}. Veja em poucos passos onde fica cada parte do app e o que você faz em cada uma.`,
    detail: 'O dia começa na Visão geral: as ordens em aberto, a agenda da semana e as equipes em campo.',
  };
  const internalAdministrator = user.role === 'administrator' && user.organization.isInternal;
  const areas = internalAdministrator ? [...AREAS, ORGANIZATIONS] : AREAS;

  return [
    welcome,
    ...areas.map((area) => ({
      name: area.name,
      title: area.name,
      icon: area.icon,
      description: area.description,
      detail: area.detail[user.role],
    })),
  ];
}
