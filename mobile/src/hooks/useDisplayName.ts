import { useCallback } from 'react';
import { useAuthStore } from '../store/authStore';

interface Person {
  id: string;
  name: string;
}

/**
 * Names people the way the signed-in user expects to read them: their own
 * name always shows as "You" (or "you" mid-sentence), everyone else by name.
 *
 *   const nameOf = useDisplayName();
 *   nameOf(task.assignedTo)                  // "You" or "Priya Shah"
 *   `Added by ${nameOf(task.createdBy, { lower: true })}` // "Added by you"
 *   nameOf(member, { first: true })          // "You" or "Priya"
 */
export function useDisplayName() {
  const myId = useAuthStore((state) => state.user?.id);

  return useCallback(
    (
      person: Person | null | undefined,
      options: { lower?: boolean; first?: boolean; fallback?: string } = {},
    ): string => {
      if (!person) return options.fallback ?? 'Unknown';
      if (myId != null && person.id === myId) return options.lower ? 'you' : 'You';
      return options.first ? (person.name.split(' ')[0] ?? person.name) : person.name;
    },
    [myId],
  );
}
