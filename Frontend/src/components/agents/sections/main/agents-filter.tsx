import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import StandardInput from '@/components/interface/input/standard-input';
import SectionLayout from '@/components/layout/section-layout';
import { Button } from '@/components/ui/button';
import { AdjustmentsHorizontalIcon } from '@heroicons/react/24/outline';
import React from 'react';

const AgentsFilter = ({
  onChange,
}: {
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
}) => {
  return (
    <SectionLayout flexDirection="row" className="justify-between items-center">
      <div>
        {/* Wrapper div remains even when button is commented out */}
        {/* <Button variant="outline">
          More Filters <AdjustmentsHorizontalIcon className="w-4 h-4" />
        </Button> */}
      </div>
      <StandardInput
        placeholder="Search agents"
        className="w-64"
        leftIconElement={MagnifyingGlassIcon}
        onChange={onChange}
      />
    </SectionLayout>
  );
};

export default AgentsFilter;
