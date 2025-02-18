'use client';

import { cn } from '@/lib/utils';
import React, { useState } from 'react';

interface StandardInputProps {
  leftIconElement?: React.ElementType;
  rightIconElement?: React.ElementType | React.ReactNode;
  className?: string;
  onClick?: () => void;
}



const StandardInput = ({
  leftIconElement: LeftIconElement,
  rightIconElement: RightIconElement,
  className,
  onClick,
  ...inputProps
}: StandardInputProps & React.ComponentProps<'input'>) => {
  const { onBlur, onFocus } = inputProps;
  const [isFocused, setIsFocused] = useState(false);
  const { placeholder } = inputProps;

  const handleFocus = (event: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(true);
    onFocus?.(event);
  };

  const handleBlur = (event: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(false);
    onBlur?.(event);
  };

  const inputContent = (
    <input
      {...inputProps}
      onFocus={handleFocus}
      onBlur={handleBlur}
      className="flex-1 bg-transparent outline-none"
      placeholder={placeholder}
    />
  );

  const leftIcon = LeftIconElement && !isFocused && (
    <LeftIconElement className="w-4 h-4 stroke-[1.75] text-gray-400" />
  );

  return (
    <div
      className={cn(
        'flex flex-row gap-2 items-center h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
        LeftIconElement && !isFocused && 'pl-2',
        RightIconElement && !isFocused && 'pr-2',
        className
      )}
      onClick={onClick}
    >
      {leftIcon}
      {inputContent}
      {typeof RightIconElement === 'object' && !isFocused && RightIconElement}
    </div>
  );
};

export default StandardInput;
