import React from 'react';

interface PageHeaderProps {
  title: string;
  children?: React.ReactNode;
}

const PageHeader = ({ title, children }: PageHeaderProps) => {
  return (
    <div className="flex flex-row justify-between items-center px-4">
      <div className="flex flex-col items-center gap-2">
        <h1 className="text-2xl font-medium">{title}</h1>
      </div>
      {children}
    </div>
  );
};

export default PageHeader;
