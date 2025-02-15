'use client';

import React from 'react';
import Image from 'next/image';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

const TemplateAvatars = ({
  users = 0,
  isLoading = false,
  randomAvatars = [],
  theme = 'light',
}: {
  users?: number;
  isLoading?: boolean;
  randomAvatars?: string[];
  theme?: 'light' | 'dark';
}) => {
  if (isLoading) return <Skeleton className="h-[24px] w-64" mode={theme} />;
  if (users === 0) return null;

  return (
    <div className="flex flex-row items-center gap-2">
      <div className="flex flex-row">
        {randomAvatars.map((src, index) => (
          <div
            key={index}
            className={cn(
              'w-6 h-6 rounded-full flex items-center justify-center -mr-2 overflow-hidden',
              index === 2 ? 'mr-0' : ''
            )}
          >
            <Image
              src={src}
              alt="AI Agent"
              className="object-fill"
              width={24}
              height={24}
              priority
            />
          </div>
        ))}
      </div>
      <span
        className={cn(
          'text-sm',
          theme === 'dark' ? 'text-white' : 'text-gray-700'
        )}
      >
        {users >= 1000 ? `${(users / 1000).toFixed(1)}k` : users} people have
        used this
      </span>
    </div>
  );
};

export default TemplateAvatars;
