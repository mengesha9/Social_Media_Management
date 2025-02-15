'use client';

import React from 'react';

import { useIntroControl } from '@/store/layout/intro-control';

import { XMarkIcon } from '@heroicons/react/24/outline';
import { CursorArrowRaysIcon } from '@heroicons/react/24/solid';

import { Button } from '@/components/ui/button';

const AsideNavigation = ({ openButton }: { openButton: boolean }) => {
  const { display, setDisplay } = useIntroControl();

  if (!display && openButton) {
    return (
      <>
        {openButton && (
          <Button
            variant="outline"
            size="icon"
            onClick={() => setDisplay(true)}
          >
            <CursorArrowRaysIcon className="w-4 h-4" />
          </Button>
        )}
      </>
    );
  }

  if (display)
    return (
      <>
        {!openButton && (
          <Button
            variant="outline"
            size="icon"
            onClick={() => setDisplay(false)}
          >
            <XMarkIcon className="w-4 h-4" />
          </Button>
        )}
      </>
    );

  return null;
};

export default AsideNavigation;
