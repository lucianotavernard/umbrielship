import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';

import { InternalLayout } from '../internal-layout';
import { PAGE_RELOAD } from '../lib/page-reload';
import { SidebarProvider } from '../ui/sidebar';
import { flushNotificationReads } from '../../testing/notification-reads';

@Component({ template: 'page' })
class Page {}

const squash = (text: string | null | undefined) => text?.replace(/\s+/g, ' ').trim();

describe('InternalLayout', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter(['dashboard', 'agenda', 'staff', 'staff/:id'].map((path) => ({ path, component: Page }))),
        { provide: PAGE_RELOAD, useValue: vi.fn() },
      ],
    });
  });

  afterEach(() => {
    // The bell's reads, empty: this spec is about the layout (AD-116).
    flushNotificationReads(TestBed.inject(HttpTestingController));
    TestBed.inject(HttpTestingController).verify();
  });

  async function settle() {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  it('workforce C9 lists Equipe técnica after Agenda and names it in the topbar', async () => {
    const fixture = TestBed.createComponent(InternalLayout);
    await settle();
    TestBed.inject(HttpTestingController)
      .expectOne('/api/me')
      .flush({
        user: {
          id: 'u1',
          name: 'Camila Rocha',
          email: 'camila@x.test',
          role: 'inspector',
          organization: { id: 'org-a', name: 'Pescados Atlântico', isInternal: false },
          organizations: [{ id: 'org-a', name: 'Pescados Atlântico', isInternal: false, role: 'inspector' }],
        },
      });
    await settle();
    const element = fixture.nativeElement as HTMLElement;

    const links = [...element.querySelectorAll<HTMLAnchorElement>('nav a')].map((link) => [
      squash(link.textContent),
      link.getAttribute('href'),
    ]);
    const agenda = links.findIndex(([label]) => label === 'Agenda');
    expect(links[agenda + 1]).toEqual(['Equipe técnica', '/staff']);

    const router = TestBed.inject(Router);
    for (const url of ['/staff', '/staff/rafael', '/staff?tab=equipes']) {
      await router.navigateByUrl(url);
      await settle();
      fixture.detectChanges();

      const crumb = element.querySelector('main[data-slot="sidebar-inset"] > header [data-slot="breadcrumb-section"]')!;
      expect(squash(crumb.parentElement!.textContent), url).toBe('Operação Equipe técnica');
      const current = [...element.querySelectorAll('nav a[aria-current="page"]')].map((link) => squash(link.textContent));
      expect(current, url).toEqual(['Equipe técnica']);
    }
  });
  function me(onboarding: unknown, withField = true) {
    return {
      user: {
        id: 'u1',
        name: 'Camila Rocha',
        email: 'camila@x.test',
        role: 'inspector',
        organization: { id: 'org-a', name: 'Pescados Atlântico', isInternal: false },
        organizations: [{ id: 'org-a', name: 'Pescados Atlântico', isInternal: false, role: 'inspector' }],
        ...(withField ? { onboarding } : {}),
      },
    };
  }

  async function load(body: ReturnType<typeof me>) {
    const fixture = TestBed.createComponent(InternalLayout);
    await settle();
    TestBed.inject(HttpTestingController).expectOne('/api/me').flush(body);
    await settle();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    return {
      fixture,
      element,
      dialog: () => element.querySelector<HTMLElement>('[role="dialog"][aria-label="Apresentação do maréOS"]'),
      counter: () => squash(element.querySelector('[data-slot="onboarding-counter"]')?.textContent),
      page: () => element.querySelector('main')?.textContent ?? '',
    };
  }

  it('onboarding C11 opens the onboarding on step 1 over any page when nothing is recorded', async () => {
    const router = TestBed.inject(Router);
    for (const url of ['/agenda', '/dashboard']) {
      await router.navigateByUrl(url);
      const view = await load(me(null));

      expect(view.dialog(), url).not.toBeNull();
      expect(view.counter(), url).toBe('Etapa 1 de 5');
      expect(squash(view.element.querySelector('[data-slot="onboarding-title"]')?.textContent), url).toBe(
        'Boas-vindas ao maréOS, Camila',
      );
      // The page that loaded stays behind it.
      expect(view.page(), url).toContain('page');
      expect(router.url, url).toBe(url);
      view.fixture.destroy();
      flushNotificationReads(TestBed.inject(HttpTestingController));
    }
  });

  it('onboarding C12 opens nothing for a recorded outcome or a response without the field', async () => {
    for (const body of [
      me({ outcome: 'completed', endedAt: '2026-12-03T10:00:00.000Z' }),
      me({ outcome: 'skipped', endedAt: '2026-12-03T10:00:00.000Z' }),
      me(undefined, false),
    ]) {
      const view = await load(body);

      expect(view.dialog(), JSON.stringify(body.user)).toBeNull();
      TestBed.inject(HttpTestingController).expectNone('/api/me/onboarding');
      view.fixture.destroy();
      flushNotificationReads(TestBed.inject(HttpTestingController));
    }
  });

  it('onboarding C16 opens again on the next load after a failed save', async () => {
    const first = await load(me(null));
    [...first.element.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')]
      .find((button) => squash(button.textContent) === 'Pular')!
      .click();
    await settle();
    first.fixture.detectChanges();
    TestBed.inject(HttpTestingController)
      .expectOne('/api/me/onboarding')
      .flush('boom', { status: 500, statusText: 'Internal Server Error' });
    await settle();
    first.fixture.detectChanges();
    // Closed for the rest of this load, though nothing was recorded.
    expect(first.dialog()).toBeNull();
    first.fixture.destroy();
    flushNotificationReads(TestBed.inject(HttpTestingController));

    // The next load: GET /me still says nothing is recorded.
    const next = await load(me(null));
    expect(next.dialog()).not.toBeNull();
    expect(next.counter()).toBe('Etapa 1 de 5');
  });

  describe('onboarding replay', () => {
    const recorded = { outcome: 'completed', endedAt: '2026-12-03T10:00:00.000Z' };
    const pescados = { id: 'org-a', name: 'Pescados Atlântico', isInternal: false };

    /** Camila Rocha, active in `organization` with `role`; an inspector of Pescados Atlântico too. */
    function meOf(role: string, organization: { id: string; name: string; isInternal: boolean }) {
      const memberships = [{ ...pescados, role: 'inspector' }];
      if (organization.id !== pescados.id) memberships.push({ ...organization, role });
      return {
        user: {
          id: 'u1',
          name: 'Camila Rocha',
          email: 'camila@x.test',
          role,
          organization,
          organizations: memberships,
          onboarding: recorded,
        },
      };
    }

    type View = Awaited<ReturnType<typeof load>>;
    const http = () => TestBed.inject(HttpTestingController);
    const sidebarOf = (fixture: ComponentFixture<InternalLayout>) =>
      fixture.debugElement.query(By.directive(SidebarProvider)).injector.get(SidebarProvider);
    const byLabel = (element: HTMLElement, label: string) =>
      element.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!;
    const avatarButton = (view: View) => byLabel(view.element.querySelector('main > header')!, 'Abrir menu da conta');
    const profileButton = (view: View) => byLabel(view.element.querySelector('[data-slot="profile"]')!, 'Abrir menu do usuário');
    const menuOf = (view: View, from: 'avatar' | 'profile') =>
      view.element.querySelector<HTMLElement>(from === 'avatar' ? 'main > header' : '[data-slot="profile"]')!;

    async function refresh(view: View) {
      await settle();
      view.fixture.detectChanges();
      await settle();
      view.fixture.detectChanges();
    }

    async function openMenu(view: View, from: 'avatar' | 'profile') {
      (from === 'avatar' ? avatarButton(view) : profileButton(view)).click();
      await refresh(view);
    }

    async function pickReplay(view: View, from: 'avatar' | 'profile') {
      [...menuOf(view, from).querySelectorAll<HTMLElement>('[role="menuitem"]')]
        .find((item) => squash(item.textContent) === 'Ver apresentação')!
        .click();
      await refresh(view);
    }

    async function replay(view: View, from: 'avatar' | 'profile') {
      await openMenu(view, from);
      await pickReplay(view, from);
    }

    async function press(view: View, label: string) {
      const dialog = view.dialog()!;
      const button =
        dialog.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`) ??
        [...dialog.querySelectorAll<HTMLButtonElement>('button')].find((item) => squash(item.textContent) === label)!;
      button.click();
      await refresh(view);
    }

    async function escape(view: View) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      await refresh(view);
    }

    async function toStep(view: View, step: number) {
      while (Number(view.counter()?.split(' ')[1]) < step) await press(view, 'Próximo');
    }

    // The user menu's own content: the top bar also holds the bell's menu.
    const isOpen = (view: View, from: 'avatar' | 'profile') =>
      menuOf(view, from)
        .querySelector('user-menu-items-ui')!
        .closest('t-dropdown-menu-content')!
        .getAttribute('data-state') === 'open';
    const stepText = (view: View) => squash(view.dialog()?.textContent) ?? '';

    it('onboarding-replay C1 lists Ver apresentação after Notificações with the help icon in both user menus', async () => {
      const view = await load(me(recorded));

      for (const from of ['profile', 'avatar'] as const) {
        await openMenu(view, from);
        const items = menuOf(view, from).querySelector('user-menu-items-ui')!;
        const entries = [...items.children].map((child) => {
          if (child.getAttribute('data-slot') === 'user-menu-header') return 'header';
          if (child.tagName === 'T-DROPDOWN-MENU-SEPARATOR') return 'rule';
          return squash(child.textContent);
        });
        expect(entries, from).toEqual(['header', 'rule', 'Conta', 'Notificações', 'Ver apresentação', 'rule', 'Sair']);

        const replayItem = [...items.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
          (item) => squash(item.textContent) === 'Ver apresentação',
        )!;
        expect(replayItem.querySelector('ng-icon')?.getAttribute('name'), from).toBe('lucideCircleHelp');
        // Drawn, not only named: an icon missing from provideIcons renders no svg.
        expect(replayItem.querySelector('ng-icon svg'), from).not.toBeNull();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await refresh(view);
      }
    });

    it('onboarding-replay C2 opens the onboarding on step 1 from either user menu and again on step 1', async () => {
      const view = await load(me(recorded));
      expect(view.dialog()).toBeNull();

      await openMenu(view, 'avatar');
      expect(isOpen(view, 'avatar')).toBe(true);
      await pickReplay(view, 'avatar');
      expect(isOpen(view, 'avatar')).toBe(false);
      expect(view.dialog()).not.toBeNull();
      expect(view.counter()).toBe('Etapa 1 de 5');

      await toStep(view, 3);
      expect(view.counter()).toBe('Etapa 3 de 5');
      await press(view, 'Fechar apresentação');
      expect(view.dialog()).toBeNull();

      await openMenu(view, 'profile');
      expect(isOpen(view, 'profile')).toBe(true);
      await pickReplay(view, 'profile');
      expect(isOpen(view, 'profile')).toBe(false);
      expect(view.dialog()).not.toBeNull();
      expect(view.counter()).toBe('Etapa 1 de 5');

      await press(view, 'Fechar apresentação');
      http().expectNone('/api/me/onboarding');
    });

    it('onboarding-replay C3 closes the phone panel when picked from the sidebar', async () => {
      const view = await load(me(recorded));
      const sidebar = sidebarOf(view.fixture);
      sidebar.isMobile.set(true);
      await refresh(view);

      byLabel(view.element, 'Abrir menu').click();
      await refresh(view);
      expect(sidebar.openMobile()).toBe(true);

      await replay(view, 'profile');
      expect(sidebar.openMobile()).toBe(false);
      expect(view.dialog()).not.toBeNull();
      expect(view.counter()).toBe('Etapa 1 de 5');

      await press(view, 'Fechar apresentação');
      http().expectNone('/api/me/onboarding');
    });

    it('onboarding-replay C4 sends nothing from Concluir, Pular, the close button or Esc', async () => {
      const view = await load(me(recorded));
      const exits: [string, number, (view: View) => Promise<void>][] = [
        ['Concluir', 5, (current) => press(current, 'Concluir')],
        ['Pular', 1, (current) => press(current, 'Pular')],
        ['Fechar apresentação', 3, (current) => press(current, 'Fechar apresentação')],
        ['Esc', 2, escape],
      ];

      for (const [exit, step, leave] of exits) {
        await replay(view, 'avatar');
        await toStep(view, step);
        expect(view.counter(), exit).toBe(`Etapa ${step} de 5`);

        await leave(view);
        expect(view.dialog(), exit).toBeNull();
        http().expectNone('/api/me/onboarding');
      }
    });

    it('onboarding-replay C5 sends nothing and opens no second dialog after a failed first save', async () => {
      const view = await load(me(null));
      expect(view.counter()).toBe('Etapa 1 de 5');
      await press(view, 'Pular');
      http().expectOne('/api/me/onboarding').flush('boom', { status: 500, statusText: 'Internal Server Error' });
      await refresh(view);
      expect(view.dialog()).toBeNull();

      const exits: [string, number, (view: View) => Promise<void>][] = [
        ['Concluir', 5, (current) => press(current, 'Concluir')],
        ['Pular', 1, (current) => press(current, 'Pular')],
        ['Fechar apresentação', 3, (current) => press(current, 'Fechar apresentação')],
        ['Esc', 2, escape],
      ];
      for (const [exit, step, leave] of exits) {
        await replay(view, 'avatar');
        expect(view.counter(), exit).toBe('Etapa 1 de 5');
        await toStep(view, step);

        await leave(view);
        http().expectNone('/api/me/onboarding');
        await refresh(view);
        expect(view.dialog(), exit).toBeNull();
      }
    });

    it('onboarding-replay C6 shows the steps of the active role and organization', async () => {
      const inspector = await load(meOf('inspector', pescados));
      await replay(inspector, 'avatar');
      expect(inspector.counter()).toBe('Etapa 1 de 5');
      expect(squash(inspector.element.querySelector('[data-slot="onboarding-title"]')?.textContent)).toBe(
        'Boas-vindas ao maréOS, Camila',
      );
      expect(stepText(inspector)).toContain('Você está em Pescados Atlântico como Inspetor.');
      inspector.fixture.destroy();
      flushNotificationReads(http());

      const administrator = await load(meOf('administrator', { id: 'org-u', name: 'maréOS', isInternal: true }));
      await replay(administrator, 'avatar');
      expect(administrator.counter()).toBe('Etapa 1 de 6');
      expect(stepText(administrator)).toContain('Você está em maréOS como Administrador.');
      await toStep(administrator, 6);
      expect(administrator.counter()).toBe('Etapa 6 de 6');
      expect(squash(administrator.element.querySelector('[data-slot="onboarding-title"]')?.textContent)).toBe(
        'Organizações',
      );
      administrator.fixture.destroy();
      flushNotificationReads(http());

      const operator = await load(meOf('operator', { id: 'org-b', name: 'Estaleiro Sul', isInternal: false }));
      await replay(operator, 'avatar');
      expect(operator.counter()).toBe('Etapa 1 de 5');
      expect(stepText(operator)).toContain('Você está em Estaleiro Sul como Operador.');
      await toStep(operator, 2);
      expect(squash(operator.dialog()!.textContent)).toContain(
        'Crie ordens com os serviços a realizar e acompanhe cada uma na Agenda.',
      );
      expect(squash(operator.dialog()!.textContent)).not.toContain('defina o responsável de cada serviço');
      http().expectNone('/api/me/onboarding');
    });

    it('onboarding-replay C7 gives the focus back to the menu button and to Abrir menu on a phone', async () => {
      const view = await load(me(recorded));

      await replay(view, 'avatar');
      await press(view, 'Fechar apresentação');
      expect(view.dialog()).toBeNull();
      expect(document.activeElement).toBe(avatarButton(view));

      await replay(view, 'profile');
      await escape(view);
      expect(view.dialog()).toBeNull();
      expect(document.activeElement).toBe(profileButton(view));

      const sidebar = sidebarOf(view.fixture);
      sidebar.isMobile.set(true);
      await refresh(view);
      byLabel(view.element, 'Abrir menu').click();
      await refresh(view);
      await replay(view, 'profile');
      await press(view, 'Pular');
      expect(view.dialog()).toBeNull();
      expect(document.activeElement).toBe(byLabel(view.element, 'Abrir menu'));
      http().expectNone('/api/me/onboarding');
    });

    it('onboarding-replay C8 the first-access dialog still sends completed and skipped', async () => {
      const first = await load(me(null));
      await toStep(first, 5);
      await press(first, 'Concluir');
      const completed = http().expectOne('/api/me/onboarding');
      expect(completed.request.method).toBe('POST');
      expect(completed.request.body).toEqual({ outcome: 'completed' });
      completed.flush(null, { status: 204, statusText: 'No Content' });
      await refresh(first);
      expect(first.dialog()).toBeNull();
      first.fixture.destroy();
      flushNotificationReads(http());

      const second = await load(me(null));
      await press(second, 'Fechar apresentação');
      const skipped = http().expectOne('/api/me/onboarding');
      expect(skipped.request.method).toBe('POST');
      expect(skipped.request.body).toEqual({ outcome: 'skipped' });
      skipped.flush(null, { status: 204, statusText: 'No Content' });
      await refresh(second);
      expect(second.dialog()).toBeNull();
    });
  });
});
