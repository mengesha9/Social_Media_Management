import GridSection from '@/components/layout/grid/grid-section';
import SectionLayout from '@/components/layout/section-layout';
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import React from 'react';

const ErrorDisplay = ({ message }: { message: string }) => {
  return (
    <GridSection className="pt-32">
      <SectionLayout flexDirection="column" gap="none" className="items-center">
        <div className="mb-4 flex justify-center items-center w-fit h-fit p-2 border border-gray-200 rounded-lg">
          <ExclamationTriangleIcon className="h-5 w-5" />
        </div>
        <span>{message}</span>
      </SectionLayout>
    </GridSection>
  );
};

export default ErrorDisplay;
