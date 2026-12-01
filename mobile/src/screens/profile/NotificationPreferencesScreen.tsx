import { useEffect, useState } from 'react';
import { ScrollView, Switch, View } from 'react-native';
import { Card } from '../../components/ui/Card';
import { Text } from '../../components/ui/Text';
import { Button } from '../../components/ui/Button';
import { ErrorBanner, ErrorState, Loading, SuccessBanner } from '../../components/ui/States';
import { useAsync } from '../../hooks/useAsync';
import { ApiError } from '../../api/client';
import * as notificationsApi from '../../api/notifications.api';
import type { NotificationPreference, NotificationType } from '../../types/api';
import type { RootScreenProps } from '../../navigation/types';

const LABELS: Record<NotificationType, { title: string; description: string }> = {
  task_assigned: { title: 'Assigned to you', description: 'When someone assigns you an item' },
  task_reassigned: { title: 'Reassigned to you', description: 'When an item moves to you' },
  task_completed: {
    title: 'Your items completed',
    description: 'When something you added is finished',
  },
  task_due_soon: { title: 'Due soon', description: 'A reminder before a deadline' },
  task_overdue: { title: 'Overdue', description: 'When one of your items passes its due date' },
  comment_mention: { title: 'Mentions', description: 'When someone mentions you in a comment' },
  comment_added: { title: 'Comments', description: 'Any comment on items you added or own' },
  group_invitation: { title: 'Group invitations', description: 'When you are invited to a group' },
  invitation_accepted: {
    title: 'Invitations accepted',
    description: 'When someone you invited joins',
  },
  member_removed: { title: 'Membership changes', description: 'When you are removed from a group' },
  group_updated: { title: 'Group updates', description: 'When group details change' },
  task_reaction: { title: 'Reactions', description: 'When someone reacts to a task you finished' },
};

/** Per-type in-app and push preferences (§7 NT-07). */
export function NotificationPreferencesScreen({
  navigation,
}: RootScreenProps<'NotificationPreferences'>) {
  const loaded = useAsync(() => notificationsApi.getPreferences(), []);
  const [prefs, setPrefs] = useState<NotificationPreference[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loaded.data) setPrefs(loaded.data.preferences);
  }, [loaded.data]);

  const toggle = (type: NotificationType, channel: 'inApp' | 'push') => {
    setSaved(false);
    setPrefs((prev) =>
      prev.map((pref) => (pref.type === type ? { ...pref, [channel]: !pref[channel] } : pref)),
    );
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const result = await notificationsApi.updatePreferences(prefs);
      setPrefs(result.preferences);
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save your preferences.');
    } finally {
      setSaving(false);
    }
  };

  if (loaded.loading && prefs.length === 0) return <Loading />;
  if (loaded.error && prefs.length === 0)
    return <ErrorState error={loaded.error} onRetry={loaded.reload} />;

  return (
    <ScrollView
      className="flex-1 bg-ink-50 dark:bg-ink-950"
      contentContainerClassName="p-4 pb-10 md:px-6"
    >
      <View className="w-full max-w-2xl self-center">
        {error ? <ErrorBanner message={error} /> : null}
        {saved ? <SuccessBanner message="Preferences saved." /> : null}

        <Text variant="caption" className="mb-4 leading-4">
          CoDo only notifies the people an action concerns — the assignee, the person who added an
          item, or someone mentioned. You can narrow that further here.
        </Text>

        <Card className="py-0">
          <View className="divide-y divide-ink-100 dark:divide-ink-800">
            <View className="flex-row items-center py-2.5">
              <View className="flex-1" />
              <Text variant="caption" className="w-14 text-center">
                In app
              </Text>
              <Text variant="caption" className="w-14 text-center">
                Push
              </Text>
            </View>
            {prefs.map((pref) => (
              <View key={pref.type} className="flex-row items-center py-3">
                <View className="flex-1 pr-2">
                  <Text variant="heading" className="text-[15px]">
                    {LABELS[pref.type]?.title ?? pref.type}
                  </Text>
                  <Text variant="caption" className="mt-0.5">
                    {LABELS[pref.type]?.description ?? ''}
                  </Text>
                </View>
                <View className="w-14 items-center">
                  <Switch
                    accessibilityLabel={`${LABELS[pref.type]?.title ?? pref.type} in app`}
                    value={pref.inApp}
                    onValueChange={() => toggle(pref.type, 'inApp')}
                    trackColor={{ true: '#D6CDFC', false: '#D9D4E4' }}
                    thumbColor={pref.inApp ? '#8B78F6' : '#F5F2FC'}
                  />
                </View>
                <View className="w-14 items-center">
                  <Switch
                    accessibilityLabel={`${LABELS[pref.type]?.title ?? pref.type} push`}
                    value={pref.push}
                    onValueChange={() => toggle(pref.type, 'push')}
                    trackColor={{ true: '#D6CDFC', false: '#D9D4E4' }}
                    thumbColor={pref.push ? '#8B78F6' : '#F5F2FC'}
                  />
                </View>
              </View>
            ))}
          </View>
        </Card>

        <Button
          label="Save preferences"
          onPress={save}
          loading={saving}
          size="lg"
          className="mt-5"
        />
        <Button label="Back" variant="ghost" onPress={() => navigation.goBack()} />
      </View>
    </ScrollView>
  );
}
