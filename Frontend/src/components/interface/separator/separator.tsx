import React from 'react';

import { cn } from '@/lib/utils';

interface SeparatorProps {
  className?: string;
}

const Separator = ({ className }: SeparatorProps) => {
  return (
    <div className={cn('h-px bg-gray-200 w-full rounded-md', className)} />
  );
};

export default Separator;
