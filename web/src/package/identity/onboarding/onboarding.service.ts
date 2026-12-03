import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';

/** How the User's first exit from the onboarding went (AD-130). */
export type OnboardingOutcome = 'completed' | 'skipped';

export type Onboarding = {
  outcome: OnboardingOutcome;
  endedAt: string;
};

@Service()
export class OnboardingService {
  private readonly http = inject(HttpClient);

  /** The API keeps only the first outcome; a later call answers 204 and changes nothing. */
  record(outcome: OnboardingOutcome): Observable<void> {
    return this.http.post<void>('/api/me/onboarding', { outcome });
  }
}
