/** Validation rules shared by the auth forms; they mirror the API's rules. */

export const emailRules = {
  required: 'Email is required',
  pattern: {
    value: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
    message: 'Enter a valid email address',
  },
};

export const nameRules = {
  required: 'Name is required',
  minLength: { value: 2, message: 'Name is too short' },
  maxLength: { value: 100, message: 'Name is too long' },
};

export const requiredText = (label: string) => ({
  required: `${label} is required`,
  validate: (value: string) => value.trim().length > 0 || `${label} is required`,
});

/** Group and list names: the API asks for 2-120 characters. */
export const titleRules = (label: string) => ({
  required: `${label} is required`,
  validate: (value: string) => {
    const length = value.trim().length;
    if (length === 0) return `${label} is required`;
    if (length < 2) return `${label} needs at least 2 characters`;
    if (length > 120) return `${label} can be at most 120 characters`;
    return true;
  },
});

/** Digits a phone number can contain, ignoring spaces, dashes and brackets. */
function phoneDigits(value: string): string {
  return value.replace(/[\s()-]/g, '');
}

/** True for 10-digit local numbers (India by default) or +country numbers. */
export function looksLikePhone(value: string): boolean {
  const compact = phoneDigits(value.trim());
  return /^\+?[0-9]{10,15}$/.test(compact);
}

/** Mobile number is optional on the profile (sign-in is by email). */
export const optionalPhoneRules = {
  validate: (value: string) =>
    !value.trim() || looksLikePhone(value) || 'Enter a valid mobile number',
};

/** Firebase needs at least 6; we ask for 8 so accounts are harder to guess. */
export const passwordRules = {
  required: 'Enter a password',
  minLength: { value: 8, message: 'Use at least 8 characters' },
  maxLength: { value: 128, message: 'That password is too long' },
};

export const signInPasswordRules = {
  required: 'Enter your password',
};


