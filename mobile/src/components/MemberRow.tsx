import { Pressable, View } from 'react-native';
import { Text } from './ui/Text';
import { Avatar } from './ui/Avatar';
import { RoleBadge } from './ui/Badge';
import { Icon } from './ui/Icon';
import type { Member } from '../types/api';

interface Props {
  member: Member;
  isMe?: boolean;
  /** Only admins get the manage affordance (§4 GR-07, GR-08). */
  canManage?: boolean;
  onManage?: () => void;
}

export function MemberRow({ member, isMe = false, canManage = false, onManage }: Props) {
  const content = (
    <View className="flex-row items-center gap-3 py-3">
      <Avatar
        name={member.name}
        initials={member.initials}
        imageUrl={member.profileImage}
        seed={member.id}
        presence={member.presence}
      />
      <View className="flex-1">
        <View className="flex-row items-center gap-2">
          <Text variant="heading" numberOfLines={1} className="flex-1 text-[15px]">
            {isMe ? 'You' : member.name}
          </Text>
          <RoleBadge role={member.role} />
        </View>
        <Text variant="caption" numberOfLines={1} className="mt-0.5">
          {member.presence === 'active' ? 'Active now' : 'Inactive'} {'·'} {member.email}
        </Text>
      </View>
      {canManage && !isMe ? <Icon name="chevron" size={16} color="#A09BAC" /> : null}
    </View>
  );

  if (!canManage || isMe) return content;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Manage ${member.name}`}
      onPress={onManage}
      className="active:opacity-70"
    >
      {content}
    </Pressable>
  );
}
