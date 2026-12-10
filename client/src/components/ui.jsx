import { LoaderCircle } from 'lucide-react';
import { Link } from 'react-router';

function buttonClass(variant, className) {
  return `ot-button ot-button--${variant} ${className ?? ''}`;
}

export function Button({ variant = 'primary', className, type = 'button', children, ...props }) {
  return <button type={type} className={buttonClass(variant, className)} {...props}>{children}</button>;
}

export function ButtonLink({ variant = 'primary', className, children, ...props }) {
  return <Link className={buttonClass(variant, className)} {...props}>{children}</Link>;
}

export function Input({ className = '', ...props }) {
  return <input className={`ot-input ${className}`} {...props} />;
}

export function Field({ label, children }) {
  return (
    <label className="grid gap-1.5 text-sm font-semibold">
      {label}
      {children}
    </label>
  );
}

export function Card({ as: Element = 'div', className = '', children, ...props }) {
  return <Element className={`ot-card ${className}`} {...props}>{children}</Element>;
}

export function LoadingState({ children = 'Loading…' }) {
  return (
    <p role="status" className="inline-flex min-h-12 items-center gap-2.5 text-sm font-medium text-forest">
      <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" />
      {children}
    </p>
  );
}
