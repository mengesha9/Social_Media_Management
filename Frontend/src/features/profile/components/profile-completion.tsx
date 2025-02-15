import React from 'react';

import Card from '@/components/interface/card/card';
import StandardHeader from '@/components/interface/header/standard-header';
import { CheckCircleIcon } from '@heroicons/react/24/outline';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';

const ProfileCompletion = () => {
  return (
    <Card type="default">
      <StandardHeader
        title="Build your first AI"
        className="justify-between items-center"
        size="xs"
      >
        <span className="text-xs text-gray-500">3/4 completed</span>
      </StandardHeader>
      <div className="flex flex-row items-center gap-4">
        <Progress value={70} className="h-[7px]" />
        <span className="text-xs text-gray-700 font-medium">70%</span>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex flex-row items-center gap-2">
          <CheckCircleIcon className="w-5 h-5 text-gray-500 stroke-[1.75]" />
          <span className="text-sm text-gray-500">Complete your profile</span>
        </div>
        <div className="flex flex-row items-center gap-2">
          <CheckCircleIcon className="w-5 h-5 text-gray-500 stroke-[1.75]" />
          <span className="text-sm text-gray-500">
            Clone or build from scratch
          </span>
        </div>
        <div className="flex flex-row items-center gap-2">
          <CheckCircleIcon className="w-5 h-5 text-gray-500 stroke-[1.75]" />
          <span className="text-sm text-gray-500">Deploy AI agent</span>
        </div>
        <div className="flex flex-row items-center gap-2">
          <CheckCircleIcon className="w-5 h-5 text-gray-300 stroke-[1.75]" />
          <span className="text-sm text-gray-500">Monitor performance</span>
        </div>
      </div>
      <Button variant="outline">Continue Setup</Button>
    </Card>
  );
};

export default ProfileCompletion;
