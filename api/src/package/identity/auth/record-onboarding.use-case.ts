import { Injectable } from '@nestjs/common';

import { IUsersRepository } from '../user/contracts/user-repository.contract.js';
import type { OnboardingOutcome } from '../user/user.entity.js';

type RecordOnboardingUseCaseRequest = {
  userId: string;
  outcome: OnboardingOutcome;
};

// Keeps how the User's first exit from the onboarding went; a later exit changes nothing (AD-130).
@Injectable()
export class RecordOnboardingUseCase {
  constructor(private usersRepository: IUsersRepository) {}

  async handle({
    userId,
    outcome,
  }: RecordOnboardingUseCaseRequest): Promise<void> {
    await this.usersRepository.recordOnboarding(userId, outcome, new Date());
  }
}
