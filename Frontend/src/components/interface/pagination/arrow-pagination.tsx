import React from 'react';
import { Button } from '@/components/ui/button';
import { ArrowLeftIcon, ArrowRightIcon } from '@heroicons/react/24/outline';

const ArrowPagination = ({
  onPrev,
  onNext,
}: {
  onPrev: () => void;
  onNext: () => void;
}) => {
  return (
    <div className="flex flex-row gap-2">
      <Button onClick={onPrev} variant="outline" size="icon">
        <ArrowLeftIcon className="w-4 h-4" />
      </Button>
      <Button onClick={onNext} variant="outline" size="icon">
        <ArrowRightIcon className="w-4 h-4" />
      </Button>
    </div>
  );
};

export default ArrowPagination;
