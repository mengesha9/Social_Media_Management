import { cn } from '@/lib/utils';

function Skeleton({
  className,
  mode = 'light',
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { mode?: 'light' | 'dark' }) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-md',
        mode === 'dark' ? 'bg-gray-500/30' : 'bg-gray-200/50',
        className
      )}
      {...props}
    />
  );
}

export { Skeleton };

// bg-gray-200/30
