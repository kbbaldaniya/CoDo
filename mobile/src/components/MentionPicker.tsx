import { useCallback, useMemo, useState } from 'react';
import { Pressable, View, type TextInputSelectionChangeEvent } from 'react-native';
import { Text } from './ui/Text';
import { Avatar } from './ui/Avatar';
import type { Member } from '../types/api';

/** First name as people type it in a mention: "@Priya". */
export function mentionHandle(name: string): string {
  return (name.trim().split(/\s+/)[0] ?? name).replace(/[^\p{L}\p{N}_.'-]/gu, '');
}

/**
 * WhatsApp-style @mentions for a text field. Typing "@" (or "@pri") right
 * before the cursor opens a list of matching members; picking one replaces
 * the partial handle with "@FirstName ".
 *
 *   const mention = useMentions(text, setText, members, me?.id);
 *   <MentionList mention={mention} />
 *   <Input value={text} onChangeText={setText} onSelectionChange={mention.onSelectionChange} />
 */
export function useMentions(
  value: string,
  onChange: (next: string) => void,
  people: Member[],
  excludeId?: string,
) {
  const [cursor, setCursor] = useState<number | null>(null);

  const onSelectionChange = useCallback((event: TextInputSelectionChangeEvent) => {
    setCursor(event.nativeEvent.selection.end);
  }, []);

  // The "@partial" that ends at the cursor, if any.
  const active = useMemo(() => {
    const end = Math.min(cursor ?? value.length, value.length);
    const before = value.slice(0, end);
    const match = before.match(/(^|\s)@([\p{L}\p{N}_.'-]*)$/u);
    if (!match) return null;
    const query = match[2] ?? '';
    return { query, start: end - query.length - 1, end };
  }, [value, cursor]);

  const suggestions = useMemo(() => {
    if (!active) return [];
    const query = active.query.toLowerCase();
    return people
      .filter((person) => person.id !== excludeId)
      .filter(
        (person) =>
          !query ||
          person.name.toLowerCase().startsWith(query) ||
          person.name
            .toLowerCase()
            .split(/\s+/)
            .some((part) => part.startsWith(query)),
      )
      .slice(0, 5);
  }, [active, people, excludeId]);

  const pick = useCallback(
    (person: Member) => {
      if (!active) return;
      const handle = `@${mentionHandle(person.name)} `;
      const next =
        value.slice(0, active.start) + handle + value.slice(active.end).replace(/^\s+/, '');
      onChange(next);
      setCursor(active.start + handle.length);
    },
    [active, value, onChange],
  );

  return { suggestions, pick, onSelectionChange, open: suggestions.length > 0 };
}

/** The pop-up list of people to mention; renders nothing when closed. */
export function MentionList({ mention }: { mention: ReturnType<typeof useMentions> }) {
  if (!mention.open) return null;
  return (
    <View className="mb-2 overflow-hidden rounded-2xl border border-ink-200 bg-white dark:border-ink-700 dark:bg-ink-900">
      {mention.suggestions.map((person, index) => (
        <Pressable
          key={person.id}
          accessibilityRole="button"
          accessibilityLabel={`Mention ${person.name}`}
          onPress={() => mention.pick(person)}
          className={`flex-row items-center gap-3 px-3.5 py-2.5 active:bg-brand-50 dark:active:bg-brand-900 ${
            index > 0 ? 'border-t border-ink-200 dark:border-ink-700' : ''
          }`}
        >
          <Avatar
            name={person.name}
            initials={person.initials}
            imageUrl={person.profileImage}
            seed={person.id}
            size="xs"
          />
          <View className="flex-1">
            <Text variant="heading" className="text-[14px]" numberOfLines={1}>
              {person.name}
            </Text>
            <Text variant="caption">@{mentionHandle(person.name)}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

/**
 * Comment text with mentions of group members highlighted, so people can see
 * at a glance who was pulled into the conversation.
 */
export function MentionText({ text, people }: { text: string; people: Member[] }) {
  const handles = new Set(people.map((person) => mentionHandle(person.name).toLowerCase()));
  const parts = text.split(/(@[\p{L}\p{N}_.'-]+)/u);
  return (
    <Text variant="body" className="mt-0.5 text-[14px] leading-5">
      {parts.map((part, index) =>
        part.startsWith('@') &&
        handles.has(
          part
            .slice(1)
            .replace(/[.'-]+$/, '')
            .toLowerCase(),
        ) ? (
          <Text
            key={index}
            className="text-[14px] font-semibold text-brand-700 dark:text-brand-400"
          >
            {part}
          </Text>
        ) : (
          part
        ),
      )}
    </Text>
  );
}
