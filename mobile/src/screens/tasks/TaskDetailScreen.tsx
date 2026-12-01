import { useCallback, useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { Alert, Image, Modal, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Text } from '../../components/ui/Text';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { Icon } from '../../components/ui/Icon';
import { StatusDot } from '../../components/ui/Badge';
import { Sheet, SheetOption } from '../../components/ui/Sheet';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { SectionHeader } from '../../components/SectionHeader';
import { ActivityRow } from '../../components/ActivityRow';
import { MentionList, MentionText, useMentions } from '../../components/MentionPicker';
import { ErrorBanner, ErrorState, Loading } from '../../components/ui/States';
import { useAsync } from '../../hooks/useAsync';
import { useAuthStore } from '../../store/authStore';
import { useAppStore } from '../../store/appStore';
import { usePalette } from '../../theme/palette';
import { isOpen } from '../../theme/tokens';
import { ApiError, fileUrl } from '../../api/client';
import { pickPhoto, type PickedPhoto } from '../../utils/photo';
import { useOfflineStore } from '../../offline/queue';
import type { ReactionSummary } from '../../types/api';
import * as tasksApi from '../../api/tasks.api';
import * as groupsApi from '../../api/groups.api';
import { dueLabel, relativeTime } from '../../utils/format';
import type { RootScreenProps } from '../../navigation/types';
import { useDisplayName } from '../../hooks/useDisplayName';

/**
 * TASK SCREEN: what it is, who is responsible, and what has happened to it.
 * One button completes it; comments open from the icon in the header.
 */
export function TaskDetailScreen({ navigation, route }: RootScreenProps<'TaskDetail'>) {
  const { taskId } = route.params;
  const me = useAuthStore((state) => state.user);
  const nameOf = useDisplayName();
  const colors = usePalette();
  const invalidate = useAppStore((state) => state.invalidate);

  const detail = useAsync(() => tasksApi.getTask(taskId), [taskId]);
  const comments = useAsync(() => tasksApi.listComments(taskId), [taskId]);

  const task = detail.data?.task;
  const groupId = task?.groupId;
  const members = useAsync(
    () => (groupId ? groupsApi.listMembers(groupId) : Promise.resolve({ members: [] })),
    [groupId],
  );

  const [commentText, setCommentText] = useState('');
  // WhatsApp-style @mention suggestions while writing a comment.
  const mention = useMentions(commentText, setCommentText, members.data?.members ?? [], me?.id);
  const [posting, setPosting] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [assigneeSheet, setAssigneeSheet] = useState(false);
  const [completeSheet, setCompleteSheet] = useState(false);
  const [commentSheet, setCommentSheet] = useState(false);
  const [completionNote, setCompletionNote] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [viewPhoto, setViewPhoto] = useState(false);
  const [reactions, setReactions] = useState<ReactionSummary[] | null>(null);
  const online = useOfflineStore((state) => state.online);
  const shownReactions = reactions ?? detail.data?.reactions ?? [];
  // A fresh load of the task replaces any reactions changed on this screen.
  useEffect(() => setReactions(null), [detail.data]);

  const myRole = members.data?.members.find((member) => member.id === me?.id)?.role;
  const canEdit = Boolean(task && (task.createdBy?.id === me?.id || myRole === 'admin'));
  const commentCount = task?.commentCount ?? 0;

  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'Task',
      headerRight: () =>
        task ? (
          <View className="flex-row items-center gap-2">
            <HeaderButton
              label={commentCount > 0 ? `Comments, ${commentCount}` : 'Comments'}
              onPress={() => setCommentSheet(true)}
              badge={commentCount}
            >
              <Icon name="comment" size={18} color={colors.primary} />
            </HeaderButton>
            <HeaderButton
              label="Edit task"
              onPress={() => navigation.navigate('EditTask', { taskId })}
            >
              <Icon name="edit" size={17} color={colors.primary} />
            </HeaderButton>
            {canEdit ? (
              <HeaderButton label="Delete task" onPress={() => setConfirmDelete(true)} danger>
                <Icon name="trash" size={17} color={colors.danger} />
              </HeaderButton>
            ) : null}
          </View>
        ) : null,
    });
  }, [navigation, task, taskId, canEdit, commentCount, colors]);

  useFocusEffect(
    useCallback(() => {
      void detail.revalidate();
      void comments.revalidate();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const choosePhoto = async (source: 'camera' | 'library') => {
    try {
      const picked = await pickPhoto(source);
      if (picked) setPhoto(picked);
    } catch {
      Alert.alert('Could not use that photo', 'Please try another one.');
    }
  };

  const complete = async () => {
    // Photos need a connection; the rest of the completion can wait offline.
    if (photo && !online) {
      Alert.alert(
        "You're offline",
        'The photo can only be sent with a connection. Complete without it for now?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Complete without photo',
            onPress: () => {
              setPhoto(null);
              void finishCompletion(null);
            },
          },
        ],
      );
      return;
    }
    await finishCompletion(photo);
  };

  const finishCompletion = async (withPhoto: PickedPhoto | null) => {
    setBusy(true);
    setError(null);
    try {
      const uploaded = withPhoto ? await tasksApi.uploadTaskPhoto(taskId, withPhoto.base64) : null;
      await tasksApi.updateTaskStatus(
        taskId,
        'completed',
        completionNote.trim() || null,
        uploaded ? uploaded.path : undefined,
        task?.title,
      );
      await detail.reload();
      invalidate();
      setCompleteSheet(false);
      setCompletionNote('');
      setPhoto(null);
    } catch (err) {
      setCompleteSheet(false);
      setError(err instanceof ApiError ? err.message : 'Could not complete this task.');
    } finally {
      setBusy(false);
    }
  };

  const reopen = async () => {
    setBusy(true);
    setError(null);
    try {
      await tasksApi.updateTaskStatus(taskId, 'pending', null, undefined, task?.title);
      await detail.reload();
      invalidate();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update this task.');
    } finally {
      setBusy(false);
    }
  };

  const react = async (emoji: string) => {
    const current = shownReactions;
    const mine = current.some((r) => r.emoji === emoji && r.mine);
    try {
      const result = await tasksApi.setReaction(taskId, emoji, !mine, current);
      setReactions(result.reactions);
    } catch (err) {
      Alert.alert('Could not react', err instanceof ApiError ? err.message : 'Please try again.');
    }
  };

  const reassign = async (userId: string | null) => {
    setBusy(true);
    setError(null);
    try {
      await tasksApi.assignTask(taskId, userId);
      await detail.reload();
      invalidate();
      setAssigneeSheet(false);
    } catch (err) {
      setAssigneeSheet(false);
      setError(err instanceof ApiError ? err.message : 'Could not change who is responsible.');
    } finally {
      setBusy(false);
    }
  };

  const postComment = async () => {
    const body = commentText.trim();
    if (!body) return;
    setPosting(true);
    setCommentError(null);
    try {
      await tasksApi.addComment(taskId, body);
      setCommentText('');
      await comments.reload();
      await detail.reload();
    } catch (err) {
      setCommentError(err instanceof ApiError ? err.message : 'Could not post your comment.');
    } finally {
      setPosting(false);
    }
  };

  const removeTask = async () => {
    setBusy(true);
    try {
      await tasksApi.deleteTask(taskId);
      invalidate();
      navigation.goBack();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete this task.');
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  };

  if (detail.loading && !task) return <Loading />;
  if (detail.error && !task) return <ErrorState error={detail.error} onRetry={detail.reload} />;
  if (!task) return null;

  const open = isOpen(task.status);

  return (
    <View className="flex-1 bg-ink-50 dark:bg-ink-950">
      <ScrollView
        contentContainerClassName="p-4 pb-32 md:px-6"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={detail.refreshing}
            onRefresh={() => {
              void detail.refresh();
              void comments.refresh();
            }}
            tintColor={colors.primary}
          />
        }
      >
        <View className="w-full max-w-3xl self-center">
          {error ? <ErrorBanner message={error} /> : null}

          {/* what it is */}
          <Card className="mb-4">
            <Text variant="caption" numberOfLines={1} className="mb-1.5">
              {task.groupTitle} · {task.listTitle}
            </Text>
            <View className="flex-row items-center gap-2.5">
              <StatusDot status={task.status} />
              <Text variant="title" className={`flex-1 ${open ? '' : 'line-through opacity-60'}`}>
                {task.title}
              </Text>
            </View>
            {task.quantity ? (
              <Text variant="label" className="mt-1.5">
                {task.quantity}
              </Text>
            ) : null}
            {task.description ? (
              <Text variant="body" className="mt-2 leading-5">
                {task.description}
              </Text>
            ) : null}
          </Card>

          {/* who / when */}
          <Card className="mb-4">
            <SectionHeader title="Responsibility" />

            <View className="flex-row items-center gap-3 py-2">
              <Avatar
                name={task.createdBy?.name ?? 'Unknown'}
                initials={task.createdBy?.initials}
                imageUrl={task.createdBy?.profileImage}
                seed={task.createdBy?.id ?? 0}
                size="sm"
              />
              <View className="flex-1">
                <Text variant="label">Added by</Text>
                <Text variant="heading" className="text-[15px]">
                  {nameOf(task.createdBy)}
                </Text>
              </View>
              <Text variant="caption">{relativeTime(task.createdAt)}</Text>
            </View>

            <View className="border-t border-ink-200 pt-2 dark:border-ink-700">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Change who is responsible"
                onPress={() => setAssigneeSheet(true)}
                className="flex-row items-center gap-3 py-2 active:opacity-70"
              >
                {task.assignedTo ? (
                  <Avatar
                    name={task.assignedTo.name}
                    initials={task.assignedTo.initials}
                    imageUrl={task.assignedTo.profileImage}
                    seed={task.assignedTo.id}
                    size="sm"
                  />
                ) : (
                  <View className="h-9 w-9 items-center justify-center rounded-full border border-dashed border-ink-300 dark:border-ink-700">
                    <Icon name="user" size={14} color={colors.muted} />
                  </View>
                )}
                <View className="flex-1">
                  <Text variant="label">Assigned to</Text>
                  <Text variant="heading" className="text-[15px]">
                    {nameOf(task.assignedTo, { fallback: 'Nobody yet' })}
                  </Text>
                  {task.assignedBy ? (
                    <Text variant="caption" className="mt-0.5">
                      by {nameOf(task.assignedBy, { lower: true })} ·{' '}
                      {relativeTime(task.assignedAt)}
                    </Text>
                  ) : null}
                </View>
                <Text className="text-sm font-semibold text-brand-600 dark:text-brand-400">
                  Change
                </Text>
              </Pressable>
            </View>

            <View className="mt-1 border-t border-ink-200 pt-3 dark:border-ink-700">
              <Text variant="label">Due date</Text>
              <Text
                variant="heading"
                className={`text-[15px] ${task.isOverdue ? 'text-[#C45C65] dark:text-[#E07F88]' : ''}`}
              >
                {dueLabel(task.dueDate)}
              </Text>
            </View>

            {task.completedAt ? (
              <View className="mt-3 rounded-xl bg-[#DDF5EA] p-3 dark:bg-[#3FBF8A]/15">
                <Text className="text-[13px] font-semibold text-[#328C70] dark:text-[#83D9BD]">
                  Completed {relativeTime(task.completedAt)}
                </Text>
                {task.completionNote ? (
                  <Text variant="caption" className="mt-1 leading-4">
                    “{task.completionNote}”
                  </Text>
                ) : null}
                {task.completionPhoto ? (
                  <Pressable
                    accessibilityRole="imagebutton"
                    accessibilityLabel="Open the completion photo"
                    onPress={() => setViewPhoto(true)}
                    className="mt-2.5 active:opacity-80"
                  >
                    <Image
                      source={{ uri: fileUrl(task.completionPhoto) ?? undefined }}
                      accessibilityIgnoresInvertColors
                      style={{ width: '100%', height: 160, borderRadius: 12 }}
                      className="bg-ink-100 dark:bg-ink-800"
                      resizeMode="cover"
                    />
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {/* reactions: a friendly thank-you once something is done */}
            {!open ? (
              <View className="mt-3 flex-row flex-wrap gap-2">
                {tasksApi.REACTIONS.map((emoji) => {
                  const summary = shownReactions.find((r) => r.emoji === emoji);
                  const mine = Boolean(summary?.mine);
                  return (
                    <Pressable
                      key={emoji}
                      accessibilityRole="button"
                      accessibilityState={{ selected: mine }}
                      accessibilityLabel={`React ${emoji}${summary ? `, ${summary.count}` : ''}`}
                      onPress={() => void react(emoji)}
                      onLongPress={() =>
                        summary
                          ? Alert.alert(
                              emoji,
                              summary.names
                                .map((name) => (name === me?.name ? 'You' : name))
                                .join('\n'),
                            )
                          : undefined
                      }
                      className={`flex-row items-center gap-1 rounded-full border px-2.5 py-1.5 active:opacity-70 ${
                        mine
                          ? 'border-brand-600 bg-brand-50 dark:border-brand-400 dark:bg-brand-900'
                          : 'border-ink-200 bg-white dark:border-ink-700 dark:bg-ink-900'
                      }`}
                    >
                      <Text className="text-[15px]">{emoji}</Text>
                      {summary ? (
                        <Text
                          className={`text-xs font-semibold ${
                            mine
                              ? 'text-brand-700 dark:text-brand-400'
                              : 'text-ink-600 dark:text-ink-300'
                          }`}
                        >
                          {summary.count}
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </Card>

          {/* history */}
          <Card>
            <SectionHeader title="Activity history" />
            {(detail.data?.activity.length ?? 0) === 0 ? (
              <Text variant="caption">No changes recorded yet.</Text>
            ) : (
              <View className="divide-y divide-ink-200 dark:divide-ink-700">
                {detail.data?.activity.map((entry) => (
                  <ActivityRow key={entry.id} activity={entry} />
                ))}
              </View>
            )}
          </Card>
        </View>
      </ScrollView>

      {/* the one action people come here for: complete it, or undo that */}
      <View className="absolute bottom-0 left-0 right-0 border-t border-ink-200 bg-ink-50 px-4 pb-8 pt-3 dark:border-ink-700 dark:bg-ink-950 md:px-6">
        {open ? (
          <Button
            label="Mark as complete"
            size="lg"
            icon={<Icon name="check" size={18} color={colors.onPrimary} />}
            onPress={() => setCompleteSheet(true)}
          />
        ) : (
          <Button
            label="Mark as pending"
            size="lg"
            variant="outline"
            loading={busy}
            icon={<Icon name="clock" size={18} color={colors.primary} />}
            onPress={() =>
              Alert.alert(
                'Mark as pending?',
                'The task goes back to the to-do list for everyone.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Mark pending', onPress: () => void reopen() },
                ],
              )
            }
          />
        )}
      </View>

      {/* assignee picker */}
      <Sheet
        visible={assigneeSheet}
        title="Who is responsible?"
        onClose={() => setAssigneeSheet(false)}
      >
        <SheetOption
          label="Nobody"
          description="Leave this task unassigned"
          selected={task.assignedTo === null}
          onPress={() => void reassign(null)}
        />
        {members.data?.members.map((member) => (
          <SheetOption
            key={member.id}
            label={nameOf(member)}
            description={member.presence === 'active' ? 'Active now' : 'Inactive'}
            selected={task.assignedTo?.id === member.id}
            leading={
              <Avatar
                name={member.name}
                initials={member.initials}
                imageUrl={member.profileImage}
                seed={member.id}
                size="sm"
              />
            }
            onPress={() => void reassign(member.id)}
          />
        ))}
      </Sheet>

      {/* completion note */}
      <Sheet
        visible={completeSheet}
        title="Mark as completed"
        onClose={() => setCompleteSheet(false)}
      >
        <Text variant="body" className="mb-3 leading-5">
          Add a note if there is something the others should know. It is optional.
        </Text>
        <Input
          placeholder="Got the large bottle, the small one was out of stock"
          value={completionNote}
          onChangeText={setCompletionNote}
          multiline
        />
        {photo ? (
          <View className="mt-3">
            <Image
              source={{ uri: photo.uri }}
              accessibilityIgnoresInvertColors
              accessibilityLabel="Photo to attach"
              style={{ width: '100%', height: 160, borderRadius: 12 }}
              resizeMode="cover"
            />
            <Button label="Remove photo" variant="ghost" size="sm" onPress={() => setPhoto(null)} />
          </View>
        ) : (
          <View className="mt-3 flex-row gap-2">
            <Button
              label="📷 Take photo"
              variant="outline"
              size="sm"
              className="flex-1"
              onPress={() => void choosePhoto('camera')}
            />
            <Button
              label="🖼️ Choose photo"
              variant="outline"
              size="sm"
              className="flex-1"
              onPress={() => void choosePhoto('library')}
            />
          </View>
        )}
        <Button
          label="Mark completed"
          className="mt-4"
          loading={busy}
          onPress={() => void complete()}
        />
      </Sheet>

      {/* comments */}
      <Sheet
        visible={commentSheet}
        title={commentCount > 0 ? `Comments (${commentCount})` : 'Comments'}
        onClose={() => setCommentSheet(false)}
      >
        {(comments.data?.items.length ?? 0) === 0 ? (
          <Text variant="body" className="mb-3 leading-5">
            No comments yet. Mention someone with @ to notify just them.
          </Text>
        ) : (
          <View className="mb-4 gap-3.5">
            {comments.data?.items.map((comment) => (
              <View key={comment.id} className="flex-row items-start gap-3">
                <Avatar
                  name={comment.author?.name ?? 'Unknown'}
                  initials={comment.author?.initials}
                  imageUrl={comment.author?.profileImage}
                  seed={comment.author?.id ?? 0}
                  size="xs"
                />
                <View className="flex-1">
                  <View className="flex-row items-center gap-2">
                    <Text variant="heading" className="text-[14px]">
                      {nameOf(comment.author)}
                    </Text>
                    <Text variant="caption">{relativeTime(comment.createdAt)}</Text>
                  </View>
                  <MentionText text={comment.comment} people={members.data?.members ?? []} />
                </View>
              </View>
            ))}
          </View>
        )}
        {commentError ? <ErrorBanner message={commentError} /> : null}
        <MentionList mention={mention} />
        <Input
          placeholder="Write a comment… type @ to mention someone"
          value={commentText}
          onChangeText={setCommentText}
          onSelectionChange={mention.onSelectionChange}
          multiline
        />
        <Button
          label="Post comment"
          className="mt-3"
          loading={posting}
          disabled={commentText.trim().length === 0}
          onPress={() => void postComment()}
        />
      </Sheet>

      <Modal
        visible={viewPhoto}
        transparent
        animationType="fade"
        onRequestClose={() => setViewPhoto(false)}
      >
        <Pressable
          accessibilityLabel="Close photo"
          onPress={() => setViewPhoto(false)}
          className="flex-1 items-center justify-center bg-black/90 p-4"
        >
          {task.completionPhoto ? (
            <Image
              source={{ uri: fileUrl(task.completionPhoto) ?? undefined }}
              accessibilityIgnoresInvertColors
              style={{ width: '100%', height: '100%' }}
              resizeMode="contain"
            />
          ) : null}
        </Pressable>
      </Modal>

      <ConfirmDialog
        visible={confirmDelete}
        title="Delete this task?"
        message="It will disappear for everyone in the group. This cannot be undone."
        confirmLabel="Delete"
        destructive
        loading={busy}
        onConfirm={removeTask}
        onCancel={() => setConfirmDelete(false)}
      />
    </View>
  );
}

/** Round, clearly separate buttons for the task's header actions. */
function HeaderButton({
  label,
  onPress,
  badge = 0,
  danger = false,
  children,
}: {
  label: string;
  onPress: () => void;
  badge?: number;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      className={`h-9 w-9 items-center justify-center rounded-full active:opacity-70 ${
        danger ? 'bg-[#FFE3E3] dark:bg-[#C45C65]/20' : 'bg-brand-50 dark:bg-brand-900'
      }`}
    >
      {children}
      {badge > 0 ? (
        <View className="absolute -right-1 -top-1 min-w-[18px] items-center rounded-full bg-accent px-1">
          <Text className="text-2xs font-bold text-heading dark:text-heading">
            {badge > 99 ? '99+' : badge}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}
