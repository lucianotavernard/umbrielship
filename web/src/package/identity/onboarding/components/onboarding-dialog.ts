import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  HostListener,
  inject,
  Injector,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';

import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowLeft,
  lucideArrowRight,
  lucideBuilding2,
  lucideCheck,
  lucideClipboardCheck,
  lucideClipboardList,
  lucideLayoutDashboard,
  lucideShip,
  lucideUsers,
  lucideX,
} from '@ng-icons/lucide';

import { lockBodyScroll } from '../../../shared/components/lib/body-scroll-lock';
import { Button } from '../../../shared/components/ui/button';
import { OnboardingOutcome, OnboardingService } from '../onboarding.service';
import { OnboardingUser, onboardingSteps } from '../onboarding-steps';

/**
 * The onboarding (AD-129 to AD-132): a modal of steps over the current page. "Concluir" on the last
 * step records `completed`; "Pular", the close button and Esc record `skipped`. A click outside does
 * nothing, so an accidental click records nothing. A failed save shows nothing: the next load of the
 * app opens it again. Opened from "Ver apresentação" (`recordsOutcome` false), no exit sends
 * anything (AD-133).
 */
@Component({
  selector: 'onboarding-dialog-ui',
  imports: [NgIcon, Button],
  viewProviders: [
    provideIcons({
      lucideArrowLeft,
      lucideArrowRight,
      lucideBuilding2,
      lucideCheck,
      lucideClipboardCheck,
      lucideClipboardList,
      lucideLayoutDashboard,
      lucideShip,
      lucideUsers,
      lucideX,
    }),
  ],
  host: { class: 'contents' },
  template: `
    <div
      data-slot="onboarding-backdrop"
      animate.enter="animate-fade-in duration-500"
      class="fixed inset-0 z-50 bg-black/30 supports-backdrop-filter:backdrop-blur-xs"
    ></div>

    <div
      #panel
      role="dialog"
      aria-modal="true"
      aria-label="Apresentação do maréOS"
      tabindex="-1"
      data-slot="onboarding-dialog"
      animate.enter="animate-slide-in duration-500"
      class="fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-[480px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-y-auto rounded-xl bg-popover text-popover-foreground shadow-[0_24px_60px_rgba(21,44,59,0.22)] ring-1 ring-foreground/10 outline-none"
    >
      <header class="flex items-center justify-between gap-3 px-6 pt-5">
        <span data-slot="onboarding-counter" class="text-[11px] font-semibold tracking-[0.6px] text-muted-foreground uppercase">
          Etapa {{ index() + 1 }} de {{ steps().length }}
        </span>
        <button
          tButton
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Fechar apresentação"
          data-slot="onboarding-close"
          (click)="exit('skipped')"
        >
          <ng-icon name="lucideX" />
        </button>
      </header>

      <div class="flex flex-col gap-4 px-6 pt-3 pb-6">
        <span class="grid size-11 place-items-center rounded-lg bg-primary/10 text-primary" aria-hidden="true">
          <ng-icon data-slot="onboarding-icon" [attr.data-icon]="step().icon" [name]="step().icon" size="22" />
        </span>
        <div class="flex flex-col gap-2">
          <h2 data-slot="onboarding-title" class="text-[19px] leading-tight font-semibold tracking-[-0.3px] text-foreground">
            {{ step().title }}
          </h2>
          <p data-slot="onboarding-description" class="text-[13px] leading-relaxed text-foreground/80">
            {{ step().description }}
          </p>
          <p data-slot="onboarding-detail" class="text-[13px] leading-relaxed text-muted-foreground">
            {{ step().detail }}
          </p>
        </div>
        <div class="flex gap-1.5" aria-hidden="true">
          @for (item of steps(); track item.name; let i = $index) {
            <span class="h-1 flex-1 rounded-full" [class]="i <= index() ? 'bg-primary' : 'bg-muted'"></span>
          }
        </div>
      </div>

      <footer class="flex items-center gap-2 border-t bg-muted/40 px-6 py-4">
        @if (!isLast()) {
          <button tButton type="button" variant="ghost" (click)="exit('skipped')">Pular</button>
        }
        <div class="ml-auto flex items-center gap-2">
          @if (index() > 0) {
            <button tButton type="button" variant="outline" (click)="back()">
              <ng-icon name="lucideArrowLeft" />
              Voltar
            </button>
          }
          @if (isLast()) {
            <button tButton type="button" data-slot="onboarding-primary" (click)="exit('completed')">
              <ng-icon name="lucideCheck" />
              Concluir
            </button>
          } @else {
            <button tButton type="button" data-slot="onboarding-primary" (click)="next()">
              Próximo
              <ng-icon name="lucideArrowRight" />
            </button>
          }
        </div>
      </footer>
    </div>
  `,
})
export class OnboardingDialog {
  private readonly onboardingService = inject(OnboardingService);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');

  readonly user = input.required<OnboardingUser>();
  /** False for a replay from the user menu: the exit closes the dialog and sends nothing. */
  readonly recordsOutcome = input(true);
  /** The User left through the dialog; the host removes it. */
  readonly closed = output<void>();

  protected readonly steps = computed(() => onboardingSteps(this.user()));
  protected readonly index = signal(0);
  protected readonly step = computed(() => this.steps()[this.index()]);
  protected readonly isLast = computed(() => this.index() === this.steps().length - 1);

  private ended = false;

  constructor() {
    const unlock = lockBodyScroll(this.document);
    inject(DestroyRef).onDestroy(unlock);
    afterNextRender(() => this.panel().nativeElement.focus());
  }

  /** Focus that leaves the dialog comes back to it: the page behind is not reachable (aria-modal). */
  @HostListener('document:focusin', ['$event'])
  protected onFocusIn(event: FocusEvent) {
    const panel = this.panel().nativeElement;
    if (event.target instanceof Node && !panel.contains(event.target)) panel.focus();
  }

  @HostListener('document:keydown.escape')
  protected onEscape() {
    this.exit('skipped');
  }

  protected next() {
    if (this.isLast()) return;
    this.index.update((index) => index + 1);
    // On the last step "Próximo" gives way to "Concluir": the focus it held goes there.
    afterNextRender(() => this.keepFocusInside(), { injector: this.injector });
  }

  protected back() {
    if (this.index() === 0) return;
    this.index.update((index) => index - 1);
    // Step 1 has no "Voltar": the focus it held goes to "Próximo".
    afterNextRender(() => this.keepFocusInside(), { injector: this.injector });
  }

  /** The first exit closes the dialog and records the outcome, unless it is a replay; a failed save stays silent. */
  protected exit(outcome: OnboardingOutcome) {
    if (this.ended) return;
    this.ended = true;
    if (this.recordsOutcome()) this.onboardingService.record(outcome).subscribe({ error: () => undefined });
    this.closed.emit();
  }

  /** A control removed by a step change leaves the focus nowhere: it goes to the primary button. */
  private keepFocusInside() {
    const panel = this.panel().nativeElement;
    if (panel.contains(this.document.activeElement)) return;
    const primary = panel.querySelector<HTMLElement>('[data-slot="onboarding-primary"]');
    (primary ?? panel).focus();
  }
}
