import { useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/** Password field with a show / hide eye button. */
export function PasswordInput({ className = '', ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [shown, setShown] = useState(false);
  return (
    <span className="relative mt-2 block">
      <input {...props} type={shown ? 'text' : 'password'} className={`${className} !mt-0 pe-11`} />
      <button type="button" onClick={() => setShown((v) => !v)} aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown} title={shown ? 'Hide password' : 'Show password'}
        className="absolute inset-y-0 end-0 flex w-11 items-center justify-center rounded-e-sm text-muted transition-colors hover:text-blue focus:outline-none focus-visible:text-blue">
        {shown ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </span>
  );
}
