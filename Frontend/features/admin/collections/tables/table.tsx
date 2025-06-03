import { cn } from '@/utils/ui/utils';

export function Table({ children }: { children: React.ReactNode }) {
  return <table className="w-full">{children}</table>;
}

export function TableHeader({ children }: { children: React.ReactNode }) {
  return <thead>{children}</thead>;
}

export function TableRow({ 
  children, 
  className 
}: { 
  children: React.ReactNode
  className?: string
}) {
  return <tr className={cn("flex w-full h-12", className)}>{children}</tr>;
}

export function TableHead({
  children,
  className,
  width,
  first,
  last,
}: {
  children?: React.ReactNode;
  className?: string;
  width?: string;
  first?: boolean;
  last?: boolean;
}) {
  return (
    <th
      className={cn(
        'border border-gray-200 flex items-center justify-start px-3 py-2 bg-gray-50',
        'text-sm font-medium text-gray-900',
        width ? `w-[${width}]` : 'flex-1',
        first && 'rounded-tl-sm',
        last && 'rounded-tr-sm',
        !last ? '-mr-[1px]' : 'mr-0',
        className
      )}
    >
      {children}
    </th>
  );
}

export function TableBody({ children }: { children: React.ReactNode }) {
  return <tbody className="">{children}</tbody>;
}

export function TableCell({
  children,
  width,
  first,
  last,
  className,
  lastRow,
}: {
  children: React.ReactNode;
  width?: string;
  first?: boolean;
  last?: boolean;
  className?: string;
  lastRow?: boolean;
}) {
  return (
    <td
      className={cn(
        'border border-gray-200 -mt-[1px] flex items-center justify-start px-3 py-2 bg-white',
        'text-sm text-gray-900 overflow-hidden truncate',
        !last ? '-mr-[1px]' : 'mr-0',
        width ? `w-[${width}]` : 'flex-1',
        lastRow && first ? 'rounded-bl-sm' : '',
        lastRow && last ? 'rounded-br-sm' : '',
        className
      )}
    >
      <span className="truncate">{children}</span>
    </td>
  );
}
