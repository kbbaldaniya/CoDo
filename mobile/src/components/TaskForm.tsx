import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { Controller, useForm, useWatch } from 'react-hook-form';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Text } from './ui/Text';
import { Card } from './ui/Card';
import { Input } from './ui/Input';
import { Button } from './ui/Button';
import { Avatar } from './ui/Avatar';
import { Sheet, SheetOption } from './ui/Sheet';
import { PriorityBadge } from './ui/Badge';
import { ErrorBanner } from './ui/States';
import { WebDateInput } from './ui/WebDateInput';
import { dueLabel } from '../utils/format';
import { requiredText } from '../utils/validation';
import type { Member, TaskPriority } from '../types/api';
import { useDisplayName } from '../hooks/useDisplayName';
import { useAuthStore } from '../store/authStore';
import { dueOn, parseQuickAdd } from '../utils/quickAdd';
import { MentionList, useMentions } from './MentionPicker';

export interface TaskFormValues {
  title: string;
  description: string;
  quantity: string;
  priority: TaskPriority;
  dueDate: string | null;
  assignedTo: string | null;
}

interface Props {
  members: Member[];
  initial?: Partial<TaskFormValues>;
  submitLabel: string;
  submitting: boolean;
  error?: string | null;
  onSubmit: (values: TaskFormValues) => void;
  onCancel: () => void;
  /** Shown above the form, e.g. "Adding to Weekly shopping". */
  context?: string;
}

const PRIORITIES: TaskPriority[] = ['low', 'medium', 'high', 'urgent'];

const QUICK_DATES: { label: string; days: number }[] = [
  { label: 'Today', days: 0 },
  { label: 'Tomorrow', days: 1 },
  { label: 'In 3 days', days: 3 },
  { label: 'Next week', days: 7 },
];

/**
 * Shared add/edit form. Assignment is restricted to the group's members, which
 * the API also enforces server-side (§16).
 */
export function TaskForm({
  members,
  initial,
  submitLabel,
  submitting,
  error,
  onSubmit,
  onCancel,
  context,
}: Props) {
  const nameOf = useDisplayName();
  const [priority, setPriority] = useState<TaskPriority>(initial?.priority ?? 'medium');
  const [assignedTo, setAssignedTo] = useState<string | null>(initial?.assignedTo ?? null);
  const [dueDate, setDueDate] = useState<string | null>(initial?.dueDate ?? null);
  const [assigneeSheet, setAssigneeSheet] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [quickPick, setQuickPick] = useState<string | null>(null);
  // Optional fields stay folded away unless the item already uses them.
  const [showMore, setShowMore] = useState(
    Boolean(
      initial?.quantity ||
      initial?.description ||
      (initial?.priority && initial.priority !== 'medium'),
    ),
  );

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<{ title: string; description: string; quantity: string }>({
    defaultValues: {
      title: initial?.title ?? '',
      description: initial?.description ?? '',
      quantity: initial?.quantity ?? '',
    },
  });

  // Quick add: when creating, "Milk 2L tomorrow @Priya !high" fills in the
  // other fields. Only for new tasks, so editing a title never rewrites them.
  const me = useAuthStore((state) => state.user);
  const smart = !initial?.title;
  const typedTitle = useWatch({ control, name: 'title' });
  const parsed = useMemo(
    () =>
      smart
        ? parseQuickAdd(typedTitle ?? '', members, me ? { id: me.id, name: me.name } : null)
        : null,
    [smart, typedTitle, members, me],
  );
  const detected = parsed?.matched ? parsed : null;
  // Typing "@" in the title lists the group's members to assign it to.
  const mention = useMentions(
    typedTitle ?? '',
    (next) => setValue('title', next),
    smart ? members : [],
  );

  const assignee = members.find((member) => member.id === assignedTo) ?? null;

  const quickDate = (label: string, days: number) => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    setDueDate(dueOn(date));
    setQuickPick(label);
  };

  const onPickDate = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') setShowPicker(false);
    if (event.type === 'dismissed' || !selected) return;
    setDueDate(dueOn(selected));
    setQuickPick(null);
  };

  const toValues = (values: {
    title: string;
    description: string;
    quantity: string;
  }): TaskFormValues => {
    // What was typed in the title wins over the fields below it.
    const quick = smart
      ? parseQuickAdd(values.title, members, me ? { id: me.id, name: me.name } : null)
      : null;
    const useQuick = Boolean(quick?.matched && quick.title);
    return {
      title: useQuick ? quick!.title : values.title.trim(),
      description: values.description.trim(),
      quantity: (useQuick && quick!.quantity) || values.quantity.trim(),
      priority: (useQuick && quick!.priority) || priority,
      dueDate: (useQuick && quick!.dueDate) || dueDate,
      assignedTo: useQuick && quick!.assignee ? quick!.assignee.id : assignedTo,
    };
  };

  const submit = handleSubmit((values) => onSubmit(toValues(values)));

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
      className="flex-1 bg-ink-50 dark:bg-ink-950"
    >
      <ScrollView
        className="flex-1"
        contentContainerClassName="p-4 pb-10 md:px-6"
        keyboardShouldPersistTaps="handled"
      >
        <View className="w-full max-w-2xl gap-4 self-center">
          {error ? <ErrorBanner message={error} /> : null}
          {context ? <Text variant="caption">{context}</Text> : null}

          <Controller
            control={control}
            name="title"
            rules={requiredText('Task name')}
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Task"
                maxLength={200}
                returnKeyType="done"
                onSubmitEditing={() => void submit()}
                placeholder={smart ? 'Milk 2L tomorrow @Priya !high' : 'Task name'}
                value={value}
                onChangeText={onChange}
                onSelectionChange={mention.onSelectionChange}
                onBlur={onBlur}
                error={errors.title?.message}
                autoFocus={!initial?.title}
                required
              />
            )}
          />
          <MentionList mention={mention} />

          {/* what quick add picked out of the text */}
          {detected ? (
            <View className="-mt-2 flex-row flex-wrap gap-1.5">
              <QuickChip text={`📝 ${detected.title || '…'}`} />
              {detected.quantity ? <QuickChip text={`📦 ${detected.quantity}`} /> : null}
              {detected.dueLabel ? <QuickChip text={`📅 ${detected.dueLabel}`} /> : null}
              {detected.assignee ? <QuickChip text={`👤 ${nameOf(detected.assignee)}`} /> : null}
              {detected.priority ? (
                <QuickChip
                  text={`⚡ ${detected.priority.charAt(0).toUpperCase()}${detected.priority.slice(1)}`}
                />
              ) : null}
            </View>
          ) : smart ? (
            <Text variant="caption" className="-mt-2">
              Tip: type a date (tomorrow, friday, 25/12), @name, !high or a quantity (2 kg, x3).
            </Text>
          ) : null}

          {/* assignee */}
          <View>
            <Text variant="label" className="mb-1.5">
              Assign to
            </Text>
            <Card
              onPress={() => setAssigneeSheet(true)}
              accessibilityLabel="Choose who is responsible"
            >
              <View className="flex-row items-center gap-3">
                {assignee ? (
                  <Avatar
                    name={assignee.name}
                    initials={assignee.initials}
                    imageUrl={assignee.profileImage}
                    seed={assignee.id}
                    size="sm"
                  />
                ) : (
                  <View className="h-9 w-9 items-center justify-center rounded-full border border-dashed border-ink-300 dark:border-ink-700">
                    <Text variant="caption">?</Text>
                  </View>
                )}
                <Text variant="heading" numberOfLines={1} className="flex-1 text-[15px]">
                  {nameOf(assignee, { fallback: 'Nobody yet' })}
                </Text>
                <Text className="text-sm font-semibold text-brand-600 dark:text-brand-400">
                  Change
                </Text>
              </View>
            </Card>
            <Text variant="caption" className="mt-1.5">
              Only the person you assign is notified.
            </Text>
          </View>

          {/* optional extras, folded away so the common case is a single field */}
          {showMore ? (
            <>
              <Controller
                control={control}
                name="quantity"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label="Quantity"
                    maxLength={40}
                    placeholder="2 litres, 1 dozen… (optional)"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                  />
                )}
              />

              <Controller
                control={control}
                name="description"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label="Notes"
                    placeholder="Anything the person doing it should know"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    multiline
                  />
                )}
              />

              {/* priority */}
              <View>
                <Text variant="label" className="mb-2">
                  Priority
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {PRIORITIES.map((option) => (
                    <Pressable
                      key={option}
                      accessibilityRole="button"
                      accessibilityState={{ selected: priority === option }}
                      onPress={() => setPriority(option)}
                      hitSlop={6}
                      className={`rounded-full p-1 ${
                        priority === option
                          ? 'border-2 border-brand-600'
                          : 'border-2 border-transparent'
                      }`}
                    >
                      <PriorityBadge priority={option} />
                    </Pressable>
                  ))}
                </View>
              </View>
            </>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowMore(true)}
              hitSlop={8}
              className="self-start py-1 active:opacity-60"
            >
              <Text className="text-[14px] font-semibold text-brand-600 dark:text-brand-400">
                + Add quantity, notes or priority
              </Text>
            </Pressable>
          )}

          {/* due date */}
          <View>
            <Text variant="label" className="mb-2">
              Due date
            </Text>
            <View className="mb-2 flex-row flex-wrap gap-2">
              {QUICK_DATES.map((option) => (
                <Pressable
                  key={option.label}
                  accessibilityRole="button"
                  accessibilityState={{ selected: quickPick === option.label }}
                  onPress={() => quickDate(option.label, option.days)}
                  className={`rounded-full border px-3.5 py-2.5 active:opacity-70 ${
                    quickPick === option.label
                      ? 'border-brand-600 bg-brand-50 dark:bg-brand-500/15'
                      : 'border-ink-200 bg-white dark:border-ink-700 dark:bg-ink-900'
                  }`}
                >
                  <Text
                    className={`text-[13px] ${
                      quickPick === option.label
                        ? 'font-semibold text-brand-700 dark:text-brand-300'
                        : 'text-ink-600 dark:text-ink-300'
                    }`}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              ))}
              {Platform.OS === 'web' ? (
                // Browser: the phone's own date picker, via an invisible date field.
                <View
                  className={`relative rounded-full border px-3.5 py-2.5 ${
                    dueDate && !quickPick
                      ? 'border-brand-600 bg-brand-50 dark:bg-brand-500/15'
                      : 'border-ink-200 bg-white dark:border-ink-700 dark:bg-ink-900'
                  }`}
                >
                  <Text className="text-[13px] text-ink-600 dark:text-ink-300">Pick a date…</Text>
                  <WebDateInput
                    value={dueDate ? new Date(dueDate) : null}
                    min={new Date()}
                    onPick={(date) => {
                      setDueDate(dueOn(date));
                      setQuickPick(null);
                    }}
                  />
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setShowPicker(true)}
                  className="rounded-full border border-ink-200 bg-white px-3.5 py-2.5 active:opacity-70 dark:border-ink-700 dark:bg-ink-900"
                >
                  <Text className="text-[13px] text-ink-600 dark:text-ink-300">Pick a date…</Text>
                </Pressable>
              )}
            </View>

            <View className="flex-row items-center justify-between rounded-xl border border-ink-200 bg-white px-3.5 py-3 dark:border-ink-700 dark:bg-ink-900">
              <Text variant="body" className="text-[15px]">
                {dueLabel(dueDate)}
              </Text>
              {dueDate ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear due date"
                  onPress={() => {
                    setDueDate(null);
                    setQuickPick(null);
                  }}
                  hitSlop={12}
                >
                  <Text className="text-[13px] font-semibold text-red-600 dark:text-red-400">
                    Clear
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {showPicker && Platform.OS !== 'web' ? (
              <DateTimePicker
                value={dueDate ? new Date(dueDate) : new Date()}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                minimumDate={new Date(Date.now() - 24 * 60 * 60 * 1000)}
                onChange={onPickDate}
              />
            ) : null}
            {Platform.OS === 'ios' && showPicker ? (
              <Button label="Done" variant="ghost" onPress={() => setShowPicker(false)} />
            ) : null}
          </View>

          <Button
            label={submitLabel}
            onPress={submit}
            loading={submitting}
            size="lg"
            className="mt-2"
          />
          <Button label="Cancel" variant="ghost" onPress={onCancel} />
        </View>

        <Sheet
          visible={assigneeSheet}
          title="Who is responsible?"
          onClose={() => setAssigneeSheet(false)}
        >
          <SheetOption
            label="Nobody yet"
            description="Leave it unassigned for now"
            selected={assignedTo === null}
            onPress={() => {
              setAssignedTo(null);
              setAssigneeSheet(false);
            }}
          />
          {members.map((member) => (
            <SheetOption
              key={member.id}
              label={nameOf(member)}
              description={member.presence === 'active' ? 'Active now' : 'Inactive'}
              selected={assignedTo === member.id}
              leading={
                <Avatar
                  name={member.name}
                  initials={member.initials}
                  imageUrl={member.profileImage}
                  seed={member.id}
                  size="sm"
                />
              }
              onPress={() => {
                setAssignedTo(member.id);
                setAssigneeSheet(false);
              }}
            />
          ))}
        </Sheet>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** One recognised piece of the quick-add text. */
function QuickChip({ text }: { text: string }) {
  return (
    <View className="rounded-full bg-brand-50 px-2.5 py-1 dark:bg-brand-900">
      <Text className="text-xs font-medium text-brand-700 dark:text-brand-400">{text}</Text>
    </View>
  );
}
