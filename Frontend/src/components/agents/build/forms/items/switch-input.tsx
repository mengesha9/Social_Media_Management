'use client';

import React from 'react';
import {
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Control, FieldValues, Path } from 'react-hook-form';
import { Switch } from '@/components/ui/switch';

interface SwitchInputProps<T extends FieldValues> {
  label?: string;
  labelDescription?: string;
  control: Control<T>;
  name: keyof T;
}

const SwitchInput = <T extends FieldValues>({
  label,
  labelDescription,
  control,
  name,
}: SwitchInputProps<T>) => {
  return (
    <FormField
      control={control}
      name={name as Path<T>}
      render={({ field }) => (
        <FormItem>
          <div className="flex flex-row gap-3">
            <Switch
              checked={field.value}
              onCheckedChange={field.onChange}
              id={name as string}
              className="mt-1"
            />
            <div className="flex flex-col">
              <FormLabel
                className="text-sm font-medium text-gray-800"
                htmlFor={name as string}
              >
                {label}
              </FormLabel>
              {labelDescription && (
                <FormDescription className="text-sm font-normal text-gray-600">
                  {labelDescription}
                </FormDescription>
              )}
            </div>
          </div>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};

export default SwitchInput;
