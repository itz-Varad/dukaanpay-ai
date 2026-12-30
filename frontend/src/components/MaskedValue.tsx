import React from 'react';

interface MaskedValueProps {
  blurred: boolean;
  children: React.ReactNode;
  className?: string;
}

export function MaskedValue({ blurred, children, className = '' }: MaskedValueProps) {
  return (
    <span
      className={`${blurred ? 'privacy-blur' : 'privacy-clear'} inline-block ${className}`}
      aria-label={blurred ? 'Hidden for counter privacy' : undefined}
    >
      {children}
    </span>
  );
}
