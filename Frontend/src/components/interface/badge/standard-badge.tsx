import { cn } from '@/lib/utils';
import React from 'react';

const StandardBadge = ({
  children,
  type = 'ghost',
}: {
  children: React.ReactNode;
  type?: 'ghost' | 'primary' | 'secondary' | 'warning';
}) => {
  const badgeClasses = {
    ghost: 'bg-gray-500/10 border-gray-500/20 text-gray-800',
    primary:
      'bg-purple-50 border border-purple-200 text-purple-800 font-medium',
    secondary: 'bg-gray-50 border border-gray-200 text-gray-500 font-medium',
    warning:
      'bg-orange-50 border border-orange-200 text-orange-800 font-medium',
  };

  return (
    <div
      className={cn(
        'flex flex-row items-center rounded-full px-2 py-[3px] text-xs w-fit',
        badgeClasses[type]
      )}
    >
      <span className="text-xs">{children}</span>
    </div>
  );
};

export default StandardBadge;
