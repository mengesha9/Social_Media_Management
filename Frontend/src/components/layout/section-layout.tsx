import { cn } from '@/lib/utils';

interface SectionLayoutProps {
  children: React.ReactNode;
  className?: string;
  gap?: 'xs' | 'sm' | 'md' | 'lg' | 'none';
  paddingBottom?: 'xs' | 'sm' | 'md' | 'lg' | 'none';
  paddingTop?: 'xs' | 'sm' | 'md' | 'lg' | 'none';
  flexDirection?: 'row' | 'column';
  horizontalPadding?: 'xs' | 'sm' | 'md' | 'lg' | 'none';
}

const SectionLayout = ({
  children,
  className,
  gap = 'sm',
  paddingBottom = 'none',
  paddingTop = 'none',
  flexDirection = 'column',
  horizontalPadding = 'sm',
}: SectionLayoutProps) => {
  const gapClasses = {
    none: '',
    xs: 'gap-2',
    sm: 'gap-4',
    md: 'gap-6',
    lg: 'gap-8',
  };

  const paddingBottomClasses = {
    none: '',
    xs: 'pb-2',
    sm: 'pb-4',
    md: 'pb-6',
    lg: 'pb-8',
  };

  const paddingTopClasses = {
    none: '',
    xs: 'pt-2',
    sm: 'pt-4',
    md: 'pt-6',
    lg: 'pt-8',
  };

  const horizontalPaddingClasses = {
    none: '',
    xs: 'px-2',
    sm: 'px-4',
    md: 'px-6',
    lg: 'px-8',
  };

  const gapClass = gapClasses[gap];
  const paddingBottomClass = paddingBottomClasses[paddingBottom];
  const paddingTopClass = paddingTopClasses[paddingTop];
  const horizontalPaddingClass = horizontalPaddingClasses[horizontalPadding];

  return (
    <div
      className={cn(
        'flex',
        flexDirection === 'row' ? 'flex-row' : 'flex-col',
        gapClass,
        paddingBottomClass,
        paddingTopClass,
        horizontalPaddingClass,
        className
      )}
    >
      {children}
    </div>
  );
};

export default SectionLayout;
