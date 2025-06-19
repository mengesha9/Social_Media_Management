'use client';

import {
  ADDITIONAL_NAV_LINKS,
  MAIN_NAV_LINKS,
  NavLink,
} from '@/constants/navigation';
import { cn } from '@/utils/ui/utils';
import { ChevronDown, ChevronUp, ExternalLinkIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useState } from 'react';

/**
 * NavigationLinks component that renders a section of navigation links
 */
export default function NavigationLinks({
  section,
  isAuthorized,
}: {
  section: 'main' | 'additional';
  isAuthorized: boolean;
}) {
  const links = section === 'main' ? MAIN_NAV_LINKS : ADDITIONAL_NAV_LINKS;

  return (
    <div className="flex flex-col gap-2">
      {links.map((link, index) => {
        if (!isAuthorized && link.authorized) {
          return null;
        }

        return <NavigationLink key={index} link={link} />;
      })}
    </div>
  );
}

type NavigationLinkProps = {
  link: NavLink;
  onClick?: () => void;
  className?: string;
  iconSize?: 'default' | 'sm';
  variant?: 'default' | 'dangerous';
  reverse?: boolean;
  isActive?: boolean;
};

/**
 * NavigationLink component that renders a single navigation link
 * Can be a regular link, a button with an onClick handler, or a dropdown
 */
export function NavigationLink({
  link,
  onClick,
  className,
  iconSize = 'default',
  variant = 'default',
  reverse = false,
  isActive,
}: NavigationLinkProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const path = pathname?.split('?')[0] || '';

  // Determine if this item should be active
  const isDropdownParentActive =
    link.dropdown &&
    link.dropdown.some((item) => item.href?.split('?')[0] === path);

  // Prioritize the explicitly provided isActive prop
  const isItemActive =
    isActive !== undefined
      ? isActive
      : link.href
      ? path === link.href?.split('?')[0]
      : isDropdownParentActive;

  // Different styles based on variant
  const navigationLinkClasses = {
    default: cn(
      'group text-md flex cursor-pointer flex-row items-center bg-card justify-between rounded-md text-foreground border border-transparent p-2 transition-colors duration-200 ease-in-out hover:border-border-hover hover:bg-accent',
      isItemActive &&
        'border-border-hover bg-accent dark:bg-background-elevated font-medium text-foreground',
      className
    ),
    dangerous: cn(
      'group text-md flex cursor-pointer flex-row items-center justify-between rounded-md border border-transparent bg-background p-2 text-red-500 transition-colors duration-200 ease-in-out hover:border-red-100 hover:bg-red-100 hover:text-red-600',
      className
    ),
  };

  // Icon styling
  const iconClasses = cn(
    'stroke-[1.8] group-hover:stroke-[2]',
    iconSize === 'default' && 'h-5 w-5',
    iconSize === 'sm' && 'h-4 w-4'
  );

  // Interactive link - either dropdown or with onClick handler
  if (onClick || link.dropdown) {
    return (
      <div className="flex flex-col gap-1">
        {/* Main button */}
        <button
          onClick={() => {
            if (link.dropdown) {
              setIsDropdownOpen(!isDropdownOpen);
            } else {
              onClick?.();
            }
          }}
          className={cn(
            navigationLinkClasses[variant],
            'justify-start gap-3',
            reverse && 'flex-row-reverse justify-between text-sm',
            className
          )}
          type="button"
        >
          <link.icon className={iconClasses} />
          <span className="text-md font-normal group-hover:font-medium">
            {link.label}
          </span>
          {link.dropdown &&
            (isDropdownOpen ? (
              <ChevronUp className="ml-auto h-4 w-4" />
            ) : (
              <ChevronDown className="ml-auto h-4 w-4" />
            ))}
        </button>

        {/* Dropdown content */}
        {link.dropdown && isDropdownOpen && (
          <div className="flex flex-col gap-1 pb-1">
            {link.dropdown.map((dropdown, index) => {
              // For dropdown items, check if it matches current path and tab parameter
              const dropdownPath = dropdown.href?.split('?')[0] || '';

              // Extract tab parameter from dropdown href
              const hrefTabMatch = dropdown.href?.match(/[?&]tab=([^&]*)/);
              const dropdownTab = hrefTabMatch ? hrefTabMatch[1] : null;

              // Get current tab parameter from URL
              const currentTab = searchParams?.get('tab');

              // Item is active if path matches and tab parameter matches
              const isDropdownActive =
                path === dropdownPath && dropdownTab === currentTab;

              return dropdown.href ? (
                <NavigationLink
                  key={index}
                  link={dropdown}
                  iconSize="sm"
                  reverse={true}
                  className="text-sm"
                  isActive={isDropdownActive}
                />
              ) : null;
            })}
          </div>
        )}
      </div>
    );
  }

  // Regular link
  if (link.href) {
    return (
      <Link
        href={link.href}
        className={cn(navigationLinkClasses[variant], className)}
        aria-label={link.label}
        target={link.blank ? '_blank' : undefined}
      >
        <div
          className={cn(
            'flex flex-1 flex-row items-center gap-3',
            reverse && 'flex-row-reverse justify-between'
          )}
        >
          <link.icon className={iconClasses} />
          <span className="text-md font-normal group-hover:font-medium">
            {link.label}
          </span>
        </div>
        {link.blank && <ExternalLinkIcon className="h-4 w-4" />}
      </Link>
    );
  }

  return null;
}
