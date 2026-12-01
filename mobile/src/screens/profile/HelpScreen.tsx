import { Linking, ScrollView, View } from 'react-native';
import { Card } from '../../components/ui/Card';
import { Text } from '../../components/ui/Text';
import { Button } from '../../components/ui/Button';
import { SectionHeader } from '../../components/SectionHeader';
import type { RootScreenProps } from '../../navigation/types';

const FAQ = [
  {
    q: 'Who gets notified when I assign something?',
    a: 'Only the person you assign it to. CoDo never notifies the whole group about a single assignment.',
  },
  {
    q: 'How long do invitations last?',
    a: 'An invitation expires 7 days after it is sent. An admin can send a new one at any time.',
  },
  {
    q: 'Who can delete an item?',
    a: 'The person who added it, and any group admin. Everyone in the group can change its status.',
  },
  {
    q: 'What does Active or Inactive mean next to a name?',
    a: 'Active means that person has used CoDo in the last few minutes. It is a presence hint, not a location.',
  },
  {
    q: 'What counts as completed in the charts?',
    a: 'Only items whose status is actually set to Completed. Adding an item is never counted as finishing one.',
  },
];

export function HelpScreen({ navigation }: RootScreenProps<'Help'>) {
  return (
    <ScrollView
      className="flex-1 bg-ink-50 dark:bg-ink-950"
      contentContainerClassName="p-4 pb-10 md:px-6"
    >
      <View className="w-full max-w-2xl self-center">
        <Card className="mb-4">
          <SectionHeader title="How CoDo works" />
          <Text variant="body" className="leading-5">
            Create a group for the people you share with, add lists inside it, then add items and
            assign them. CoDo records who added each item, who is responsible for it, and what has
            happened to it, so nothing depends on remembering a chat message.
          </Text>
        </Card>

        <SectionHeader title="Common questions" />
        {FAQ.map((entry) => (
          <Card key={entry.q} className="mb-3">
            <Text variant="heading" className="text-[15px]">
              {entry.q}
            </Text>
            <Text variant="body" className="mt-1.5 leading-5">
              {entry.a}
            </Text>
          </Card>
        ))}

        <Card className="mt-2">
          <SectionHeader title="Still stuck?" />
          <Text variant="body" className="mb-4 leading-5">
            Send us the details and we will get back to you.
          </Text>
          <Button
            label="Email support"
            variant="outline"
            onPress={() => void Linking.openURL('mailto:support@codo.app?subject=CoDo%20support')}
          />
        </Card>

        <Button label="Back" variant="ghost" className="mt-4" onPress={() => navigation.goBack()} />
      </View>
    </ScrollView>
  );
}
