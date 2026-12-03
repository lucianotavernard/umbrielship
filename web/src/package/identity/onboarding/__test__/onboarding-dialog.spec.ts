import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { toastState } from 'ngx-sonner';

import { authInterceptor } from '../../../shared/components/lib/auth.interceptor';
import { toast } from '../../../shared/components/ui/toaster';
import { OnboardingDialog } from '../components/onboarding-dialog';
import type { OnboardingUser } from '../onboarding-steps';

const INSPECTOR: OnboardingUser = {
  name: 'Camila Rocha',
  role: 'inspector',
  organization: { name: 'Pescados Atlântico', isInternal: false },
};

const INTERNAL_ADMINISTRATOR: OnboardingUser = {
  name: 'Luana Prado',
  role: 'administrator',
  organization: { name: 'maréOS', isInternal: true },
};

// The layout's own use: the dialog lives while `open` is true and its `closed` turns it off.
@Component({
  imports: [OnboardingDialog],
  template: `
    <button type="button" data-slot="behind">Atrás</button>
    @if (open()) {
      <onboarding-dialog-ui [user]="user()" (closed)="closedCount = closedCount + 1; open.set(false)" />
    }
  `,
})
class Host {
  open = signal(true);
  user = signal<OnboardingUser>(INSPECTOR);
  closedCount = 0;
}

const squash = (text: string | null | undefined) => text?.replace(/\s+/g, ' ').trim() ?? '';

describe('OnboardingDialog', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        // The app's interceptor too: a failed save must not reach the user as a toast.
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    vi.restoreAllMocks();
    document.body.style.overflow = '';
  });

  async function render(user: OnboardingUser = INSPECTOR) {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.user.set(user);
    fixture.autoDetectChanges();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const dialog = () => element.querySelector<HTMLElement>('[role="dialog"]');
    const button = (label: string) =>
      [...element.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
        (item) => squash(item.textContent) === label || item.getAttribute('aria-label') === label,
      );
    const click = async (label: string) => {
      const target = button(label);
      expect(target, `button ${label}`).toBeTruthy();
      target!.click();
      await fixture.whenStable();
    };
    const counter = () => squash(element.querySelector('[data-slot="onboarding-counter"]')?.textContent);
    const title = () => squash(element.querySelector('[data-slot="onboarding-title"]')?.textContent);
    return { fixture, element, dialog, button, click, counter, title };
  }

  function expectOutcome(outcome: 'completed' | 'skipped') {
    const request = TestBed.inject(HttpTestingController).expectOne('/api/me/onboarding');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ outcome });
    return request;
  }

  it('onboarding C13 sends completed once from Concluir on the last step and closes', async () => {
    const view = await render();
    for (let step = 1; step < 5; step++) await view.click('Próximo');
    expect(view.counter()).toBe('Etapa 5 de 5');

    await view.click('Concluir');

    expectOutcome('completed').flush(null, { status: 204, statusText: 'No Content' });
    expect(view.dialog()).toBeNull();
    expect(view.fixture.componentInstance.closedCount).toBe(1);
  });

  it('onboarding C14 sends skipped once from Pular, the close button and Esc and closes', async () => {
    // "Pular" on step 1.
    let view = await render();
    await view.click('Pular');
    expectOutcome('skipped').flush(null, { status: 204, statusText: 'No Content' });
    expect(view.dialog()).toBeNull();
    expect(view.fixture.componentInstance.closedCount).toBe(1);
    view.fixture.destroy();

    // The close button on step 3.
    view = await render();
    await view.click('Próximo');
    await view.click('Próximo');
    expect(view.counter()).toBe('Etapa 3 de 5');
    await view.click('Fechar apresentação');
    expectOutcome('skipped').flush(null, { status: 204, statusText: 'No Content' });
    expect(view.dialog()).toBeNull();
    expect(view.fixture.componentInstance.closedCount).toBe(1);
    view.fixture.destroy();

    // Esc on step 2, pressed twice: one request.
    view = await render();
    await view.click('Próximo');
    expect(view.counter()).toBe('Etapa 2 de 5');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await view.fixture.whenStable();
    expectOutcome('skipped').flush(null, { status: 204, statusText: 'No Content' });
    expect(view.dialog()).toBeNull();
    expect(view.fixture.componentInstance.closedCount).toBe(1);
  });

  it('onboarding C15 keeps the step and sends nothing on a click outside', async () => {
    const view = await render();
    await view.click('Próximo');
    expect(view.counter()).toBe('Etapa 2 de 5');

    view.element.querySelector<HTMLElement>('[data-slot="onboarding-backdrop"]')!.click();
    await view.fixture.whenStable();

    expect(view.dialog()).not.toBeNull();
    expect(view.counter()).toBe('Etapa 2 de 5');
    TestBed.inject(HttpTestingController).expectNone('/api/me/onboarding');
  });

  it('onboarding C16 stays closed with no error when the save fails', async () => {
    // Every entry point of the app's `toast` - toast(), .info, .warning, .error, .message and the
    // rest - adds to ngx-sonner's one shared list, so a toast shown by any of them is counted here.
    toastState.reset();
    const toasts = () => toastState.toasts().length;

    // No connection.
    let view = await render();
    await view.click('Pular');
    expectOutcome('skipped').error(new ProgressEvent('error'), { status: 0 });
    await view.fixture.whenStable();
    expect(view.dialog()).toBeNull();
    expect(toasts()).toBe(0);
    view.fixture.destroy();

    // A server error.
    view = await render();
    for (let step = 1; step < 5; step++) await view.click('Próximo');
    await view.click('Concluir');
    expectOutcome('completed').flush('boom', { status: 500, statusText: 'Internal Server Error' });
    await view.fixture.whenStable();
    expect(view.dialog()).toBeNull();
    expect(view.fixture.componentInstance.closedCount).toBe(1);
    expect(toasts()).toBe(0);

    // Control: a toast from the app's `toast` is counted, so the zeros above can fail.
    toast.warning('controle');
    expect(toasts()).toBe(1);
    toastState.reset();
  });

  it("onboarding C17 moves with Próximo and Voltar and shows each step's controls and counter", async () => {
    const view = await render();
    const controls = () => ({
      counter: view.counter(),
      pular: Boolean(view.button('Pular')),
      voltar: Boolean(view.button('Voltar')),
      proximo: Boolean(view.button('Próximo')),
      concluir: Boolean(view.button('Concluir')),
      fechar: Boolean(view.button('Fechar apresentação')),
    });

    expect(controls()).toEqual({ counter: 'Etapa 1 de 5', pular: true, voltar: false, proximo: true, concluir: false, fechar: true });
    for (const step of [2, 3, 4]) {
      await view.click('Próximo');
      expect(controls()).toEqual({ counter: `Etapa ${step} de 5`, pular: true, voltar: true, proximo: true, concluir: false, fechar: true });
    }
    await view.click('Próximo');
    expect(controls()).toEqual({ counter: 'Etapa 5 de 5', pular: false, voltar: true, proximo: false, concluir: true, fechar: true });
    expect(view.title()).toBe('Equipe técnica');

    await view.click('Voltar');
    expect(view.counter()).toBe('Etapa 4 de 5');
    expect(view.title()).toBe('Embarcações e Clientes');
    for (const step of [3, 2, 1]) {
      await view.click('Voltar');
      expect(view.counter()).toBe(`Etapa ${step} de 5`);
    }
    expect(view.title()).toBe('Boas-vindas ao maréOS, Camila');
    expect(view.button('Voltar')).toBeUndefined();
    TestBed.inject(HttpTestingController).expectNone('/api/me/onboarding');
  });

  it('onboarding C18 is a named modal dialog with the focus inside and the page scroll locked', async () => {
    const view = await render();
    await new Promise((resolve) => setTimeout(resolve));
    const dialog = view.dialog()!;

    expect(dialog.getAttribute('role')).toBe('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-label')).toBe('Apresentação do maréOS');
    expect(view.button('Fechar apresentação')?.getAttribute('aria-label')).toBe('Fechar apresentação');
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');

    // Focus that leaves for the page behind comes back.
    view.element.querySelector<HTMLButtonElement>('[data-slot="behind"]')!.focus();
    expect(dialog.contains(document.activeElement)).toBe(true);

    // "Voltar" to step 1 removes the focused button; the focus stays in the dialog.
    await view.click('Próximo');
    view.button('Voltar')!.focus();
    await view.click('Voltar');
    await new Promise((resolve) => setTimeout(resolve));
    expect(dialog.contains(document.activeElement)).toBe(true);

    await view.click('Pular');
    expectOutcome('skipped').flush(null, { status: 204, statusText: 'No Content' });
    expect(document.body.style.overflow).toBe('');
  });

  it('onboarding C24 moves the focus to the primary button when a step change removes the focused one', async () => {
    const view = await render();
    const settle = () => new Promise((resolve) => setTimeout(resolve));
    const focused = () => squash(document.activeElement?.textContent);

    // "Próximo" held the focus on step 4 and gives way to "Concluir" on step 5.
    for (let step = 1; step < 4; step++) await view.click('Próximo');
    view.button('Próximo')!.focus();
    await view.click('Próximo');
    await settle();
    expect(view.counter()).toBe('Etapa 5 de 5');
    expect(view.dialog()!.contains(document.activeElement)).toBe(true);
    expect(focused()).toBe('Concluir');

    // "Voltar" held the focus on step 2 and leaves on step 1.
    for (let step = 5; step > 2; step--) await view.click('Voltar');
    view.button('Voltar')!.focus();
    await view.click('Voltar');
    await settle();
    expect(view.counter()).toBe('Etapa 1 de 5');
    expect(view.dialog()!.contains(document.activeElement)).toBe(true);
    expect(focused()).toBe('Próximo');
  });

  it('onboarding C20 shows Organizações as step 6 of 6 for the internal administrator', async () => {
    const view = await render(INTERNAL_ADMINISTRATOR);
    for (let step = 1; step < 6; step++) await view.click('Próximo');

    expect(view.counter()).toBe('Etapa 6 de 6');
    expect(view.title()).toBe('Organizações');
    expect(view.button('Concluir')).toBeTruthy();
  });

  it('onboarding C21 shows the title, the sidebar icon and the text of each step', async () => {
    const view = await render();
    const shown = () => ({
      title: view.title(),
      icon: view.element.querySelector('[data-slot="onboarding-icon"]')?.getAttribute('data-icon'),
      text: `${squash(view.element.querySelector('[data-slot="onboarding-description"]')?.textContent)} ${squash(
        view.element.querySelector('[data-slot="onboarding-detail"]')?.textContent,
      )}`,
    });

    expect(shown()).toEqual({
      title: 'Boas-vindas ao maréOS, Camila',
      icon: 'lucideLayoutDashboard',
      text: 'Você está em Pescados Atlântico como Inspetor. Veja em poucos passos onde fica cada parte do app e o que você faz em cada uma. O dia começa na Visão geral: as ordens em aberto, a agenda da semana e as equipes em campo.',
    });
    await view.click('Próximo');
    await view.click('Próximo');
    expect(shown()).toEqual({
      title: 'Inspeções',
      icon: 'lucideClipboardCheck',
      text: 'Crie roteiros, atribua ordens e acompanhe as inspeções de campo. Responda as inspeções atribuídas enquanto a ordem e o serviço estão em andamento e conclua cada uma como aprovada ou reprovada.',
    });
    expect(view.element.querySelector('ng-icon[data-slot="onboarding-icon"] svg')).not.toBeNull();
  });
});
