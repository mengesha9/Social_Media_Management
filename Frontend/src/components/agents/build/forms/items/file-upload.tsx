'use client';

import React, { useRef } from 'react';
import { FormControl, FormField } from '@/components/ui/form';
import { Control, FieldValues, Path, useWatch } from 'react-hook-form';
import { Input } from '@/components/ui/input';
import ItemWrapper from './item-wrapper';
import {
  CloudArrowUpIcon,
  DocumentArrowUpIcon,
} from '@heroicons/react/24/outline';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface FileUploadProps<T extends FieldValues> {
  label?: string;
  labelDescription?: string;
  placeholder?: string;
  control: Control<T>;
  name: keyof T;
  required?: boolean;
  displayType?: 'row' | 'column';
}

const FileUpload = <T extends FieldValues>({
  label,
  labelDescription,
  placeholder,
  control,
  name,
  required = false,
  displayType = 'column',
}: FileUploadProps<T>) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const values = useWatch({ control, name: name as Path<T> });

  const handleClick = () => {
    if (inputRef.current) {
      inputRef.current.click();
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement> | null,
    field: FieldValues
  ) => {
    const files = e?.target.files;
    if (files && files.length > 0 && files.length <= 3) {
      const currentFiles = field.value || [];
      const newFiles = Array.from(files).slice(0, 3);
      const updatedFiles = [...currentFiles, ...newFiles];
      field.onChange(updatedFiles);
    }
    // Reset the input value by clearing the file list
    if (inputRef.current) {
      inputRef.current.value = ''; // Set the value to an empty string to reset
    }
  };

  const handleRemoveFile = (file: File, field: FieldValues) => {
    const updatedFiles = field.value.filter((f: File) => f.name !== file.name);
    field.onChange(updatedFiles);
  };

  return (
    <FormField
      control={control}
      name={name as Path<T>}
      render={({ field }) => (
        <ItemWrapper
          label={label || ''}
          labelDescription={labelDescription || ''}
          required={required}
          direction={displayType}
          name={name as Path<T>}
        >
          <div className="flex flex-col gap-2">
            {values.map((file: File, index: number) => (
              <div
                key={index}
                className="flex flex-row justify-between border border-gray-200 rounded-md p-2"
              >
                <div className="flex flex-row gap-3">
                  <div className="flex items-center justify-center gap-2 border border-gray-200 rounded-md p-2 h-fit w-fit">
                    <DocumentArrowUpIcon className="w-6 h-6" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-sm font-medium">{file.name}</span>
                    <span className="text-xs text-gray-500">
                      {(file.size / 1024).toFixed(2)} KB
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-center">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleRemoveFile(file, field)}
                    type="button"
                  >
                    Remove
                  </Button>
                </div>
              </div>
            ))}
            {values.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleClick}
                className="w-fit"
                type="button"
              >
                Upload more
              </Button>
            )}
          </div>
          <div
            className={cn(
              'cursor-pointer flex flex-col items-center justify-center gap-2 border border-gray-200 rounded-md p-4 hover:border-purple-700/20 hover:shadow-sm',
              values.length > 0 && 'hidden'
            )}
            onClick={handleClick}
          >
            <div className="flex items-center justify-center w-fit h-fit border border-gray-200 rounded-md p-3 shadow-sm">
              <CloudArrowUpIcon className="w-6 h-6" />
            </div>
            <div className="flex flex-col items-center justify-center">
              <p className="text-sm text-gray-500">
                <Button
                  variant="link"
                  className="p-0 text-purple-700"
                  onClick={handleClick}
                  type="button"
                >
                  Click to upload
                </Button>{' '}
                or drag and drop
              </p>
              <span className="text-xs text-gray-500">
                SVG, PNG, JPG or GIF (max. 800x400px)
              </span>
            </div>
          </div>
          <FormControl>
            <Input
              id={name as Path<T>}
              placeholder={placeholder || ''}
              type="file"
              required={required}
              className="hidden"
              ref={inputRef}
              onChange={(e) => handleChange(e, field)}
              multiple
            />
          </FormControl>
        </ItemWrapper>
      )}
    />
  );
};

export default FileUpload;
