import React from 'react';

import Card from '@/components/interface/card/card';
import SectionLayout from '@/components/layout/section-layout';
import SetupHeader from '@/components/agents/build/setup/setup-header';
import BillingDisplay from '@/features/agents/components/billing-display';
import { AgentSetup } from '@/hooks/use-setup';

interface StepBillingProps {
  step: number;
  onBack: () => void;
  onSkip: () => void;
  agentSetup: AgentSetup;
  onPayment: () => void;
}

const StepBilling = ({
  step,
  onBack,
  onSkip,
  agentSetup,
  onPayment,
}: StepBillingProps) => {
  return (
    <Card type="default" gap="lg" className="shadow-sm">
      <SetupHeader title="Pricing and payment" step={step + 1} />
      <SectionLayout flexDirection="column" gap="none" horizontalPadding="none">
        <BillingDisplay
          onBack={onBack}
          onSkip={onSkip}
          agentSetup={agentSetup}
          onSuccess={onPayment}
          display={{
            back: true,
            skip: true,
          }}
        />
      </SectionLayout>
      <span className="text-xs font-light text-gray-400">
        You will be redirected to checkout.
      </span>
    </Card>
  );
};

export default StepBilling;
