import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { InternalLayout } from '../internal-layout';
import { PAGE_RELOAD } from '../lib/page-reload';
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
});
