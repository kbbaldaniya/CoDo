import { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../../components/ui/Text';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Icon, IconTile, type IconName } from '../../components/ui/Icon';
import { ErrorBanner } from '../../components/ui/States';
import { useAppStore } from '../../store/appStore';
import { usePalette } from '../../theme/palette';
import { ApiError } from '../../api/client';
import * as groupsApi from '../../api/groups.api';
import type { JoinPreview } from '../../types/api';
import type { RootScreenProps } from '../../navigation/types';

const ICONS: IconName[] = [
  'home',
  'cart',
  'tools',
  'calendar',
  'sparkles',
  'bill',
  'trip',
  'users',
];

/** Pulls the code out of "codo://join/K7M4QX2P", "…/join/k7m4-qx2p" or a bare code. */
export function codeFrom(text: string): string | null {
  const fromLink = text.match(/join\/([A-Za-z0-9-\s]{6,20})/);
  const raw = (fromLink?.[1] ?? text).replace(/[\s-]/g, '').toUpperCase();
  return /^[A-Z0-9]{6,16}$/.test(raw) ? raw : null;
}

/**
 * Join a group with an invite code: typed in, scanned from a QR code, or
 * opened from a shared codo://join/<code> link. Shows which group it is
 * before joining, so nobody joins the wrong one.
 */
export function JoinGroupScreen({ navigation, route }: RootScreenProps<'JoinGroup'>) {
  const colors = usePalette();
  const insets = useSafeAreaInsets();
  const invalidate = useAppStore((state) => state.invalidate);
  const [permission, requestPermission] = useCameraPermissions();

  const [codeText, setCodeText] = useState(route.params?.code ?? '');
  const [preview, setPreview] = useState<JoinPreview | null>(null);
  const [checking, setChecking] = useState(false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const handledScan = useRef(false);

  const check = useCallback(async (input: string) => {
    const code = codeFrom(input);
    if (!code) {
      setError('That doesn’t look like an invite code. It has 8 letters and numbers.');
      return;
    }
    setChecking(true);
    setError(null);
    setPreview(null);
    try {
      setPreview(await groupsApi.previewJoin(code));
      setCodeText(code);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not check that code.');
    } finally {
      setChecking(false);
    }
  }, []);

  // Opened from a link: look the group up straight away.
  useEffect(() => {
    if (route.params?.code) void check(route.params.code);
  }, [route.params?.code, check]);

  const join = async () => {
    if (!preview) return;
    if (preview.alreadyMember) {
      navigation.replace('GroupDetail', { groupId: preview.group.id });
      return;
    }
    setJoining(true);
    setError(null);
    try {
      const result = await groupsApi.joinByCode(codeText);
      invalidate();
      navigation.replace('GroupDetail', { groupId: result.groupId });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not join the group.');
    } finally {
      setJoining(false);
    }
  };

  const openScanner = async () => {
    const granted = permission?.granted || (await requestPermission()).granted;
    if (!granted) {
      setError('Camera access is needed to scan. You can type the code instead.');
      return;
    }
    handledScan.current = false;
    setScanning(true);
  };

  const onScanned = (result: BarcodeScanningResult) => {
    if (handledScan.current) return;
    handledScan.current = true;
    setScanning(false);
    void check(result.data);
  };

  const iconName =
    preview && (ICONS as string[]).includes(preview.group.icon)
      ? (preview.group.icon as IconName)
      : 'users';

  return (
    <ScrollView
      className="flex-1 bg-ink-50 dark:bg-ink-950"
      contentContainerClassName="p-4 pb-10 md:px-6"
      keyboardShouldPersistTaps="handled"
    >
      <View className="w-full max-w-md gap-4 self-center">
        {error ? <ErrorBanner message={error} /> : null}

        <Button
          label="Scan a QR code"
          size="lg"
          icon={<Icon name="qr" size={20} color={colors.onPrimary} />}
          onPress={() => void openScanner()}
        />

        <Text variant="caption" className="text-center">
          or type the code you were sent
        </Text>

        <Input
          placeholder="e.g. K7M4QX2P"
          value={codeText}
          onChangeText={(text) => {
            setCodeText(text.toUpperCase());
            setPreview(null);
          }}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={40}
          returnKeyType="go"
          onSubmitEditing={() => void check(codeText)}
        />
        {!preview ? (
          <Button
            label="Find group"
            variant="outline"
            loading={checking}
            disabled={codeText.trim().length < 6}
            onPress={() => void check(codeText)}
          />
        ) : null}

        {preview ? (
          <Card className="items-center py-6">
            <IconTile name={iconName} color={preview.group.color} size={56} />
            <Text variant="title" className="mt-3 text-center">
              {preview.group.title}
            </Text>
            <Text variant="caption" className="mt-0.5">
              {preview.group.memberCount} {preview.group.memberCount === 1 ? 'member' : 'members'}
            </Text>
            {preview.group.description ? (
              <Text variant="body" className="mt-2 text-center">
                {preview.group.description}
              </Text>
            ) : null}
            <Button
              label={preview.alreadyMember ? "You're already in · Open group" : 'Join group'}
              className="mt-5 self-stretch"
              loading={joining}
              onPress={() => void join()}
            />
          </Card>
        ) : null}
      </View>

      <Modal visible={scanning} animationType="slide" onRequestClose={() => setScanning(false)}>
        <View className="flex-1 bg-black">
          <CameraView
            style={{ flex: 1 }}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={scanning ? onScanned : undefined}
          />
          {/* framing guide */}
          <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
            <View className="h-64 w-64 rounded-3xl border-4 border-white/80" />
            <Text className="mt-4 text-[15px] font-semibold text-white dark:text-white">
              Point at the group’s QR code
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => setScanning(false)}
            className="absolute self-center rounded-full bg-white/90 px-6 py-3"
            style={{ bottom: insets.bottom + 24 }}
          >
            <Text className="text-[15px] font-semibold text-heading dark:text-heading">Cancel</Text>
          </Pressable>
        </View>
      </Modal>
    </ScrollView>
  );
}
