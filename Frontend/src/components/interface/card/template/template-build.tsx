'use client';

import React from 'react';
import Image from 'next/image';

import { TemplateType, TemplateTypeIcons } from '@/lib/enums/template';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

const TemplateBuild = ({
  type,
  isLoading = false,
  theme = 'light',
}: {
  type: TemplateType | null;
  isLoading?: boolean;
  theme?: 'light' | 'dark';
}) => {
  if (isLoading) {
    return <Skeleton className="h-7 w-24" />;
  }

  if (!type) {
    return null;
  }

  return (
    <div
      className={cn(
        'flex flex-row gap-[6px] items-center rounded-full h-7 py-1 px-3 w-fit',
        theme === 'dark'
          ? 'border border-gray-50 bg-white shadow-sm'
          : 'border border-gray-200 bg-white'
      )}
    >
      <Image
        src={
          TemplateTypeIcons[type] || TemplateTypeIcons[TemplateType.NOT_FOUND]
        }
        alt={type}
        width={12}
        height={12}
        priority
      />
      <span
        className={cn(
          'text-xs font-medium text-gray-700 leading-[12px] pt-[0.5px]'
        )}
      >
        Launch now
      </span>
    </div>
  );
};

export default TemplateBuild;
