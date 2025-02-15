import { cn } from '@/lib/utils';
import React from 'react';

interface CardButtonProps {
  onClick: () => void;
  selected: boolean;
  icon: React.ElementType;
  label: string;
}

const CardButton = ({ onClick, selected, icon, label }: CardButtonProps) => {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex flex-row items-center gap-3 h-fit bg-white border border-gray-200 rounded-md p-4',
        selected && 'shadow-sm border-gray-300 bg-gray-50'
      )}
    >
      <div className="flex items-center justify-center p-2 border border-gray-200 rounded-md">
        {React.createElement(icon, {
          className: 'w-4 h-4 text-gray-900',
        })}
      </div>
      <span className="text-sm font-medium text-gray-900">
        {label.charAt(0).toUpperCase() + label.slice(1)}
      </span>
    </button>
  );
};

export default CardButton;
