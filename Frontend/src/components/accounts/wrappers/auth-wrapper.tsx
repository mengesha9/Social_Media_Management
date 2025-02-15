'use client';

import React, { useState } from 'react';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

import Auth from '@/features/auth/components/agents/auth';
import Register from '@/features/auth/components/agents/register';

type FormStatus = 'sign-up' | 'log-in';

const AuthWrapper = () => {
  const [formStatus, setFormStatus] = useState<FormStatus>('log-in');

  const handleFormStatusChange = (value: string) => {
    setFormStatus(value as FormStatus);
  };

  return (
    <Tabs
      defaultValue={formStatus}
      className="w-full flex flex-col gap-4"
      onValueChange={handleFormStatusChange}
    >
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="sign-up">Sign up</TabsTrigger>
        <TabsTrigger value="log-in">Log in</TabsTrigger>
      </TabsList>
      <TabsContent value="sign-up">
        <Register />
      </TabsContent>
      <TabsContent value="log-in">
        <Auth />
      </TabsContent>
    </Tabs>
  );
};

export default AuthWrapper;
