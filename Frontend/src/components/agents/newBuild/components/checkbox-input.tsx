'use client';

import React from 'react';
import {
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Control, FieldValues, Path } from 'react-hook-form';
import { Checkbox } from '@/components/ui/checkbox';

interface CheckboxInputProps<T extends FieldValues> {
  label?: string | React.ReactNode;
  control: Control<T>;
  name: keyof T;
}

const CheckboxInput = <T extends FieldValues>({
  label,
  control,
  name,
}: CheckboxInputProps<T>) => {
  return (
    <FormField
      control={control}
      name={name as Path<T>}
      render={({ field }) => (
        <FormItem>
          <div className="flex flex-row items-center gap-2">
            <Checkbox checked={field.value} onCheckedChange={field.onChange} />
            <FormLabel
              className="text-sm font-normal text-gray-800"
              htmlFor={name as string}
            >
              {label}
            </FormLabel>
          </div>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};

export default CheckboxInput;
