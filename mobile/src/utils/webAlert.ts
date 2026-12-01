import { Alert, Platform, type AlertButton } from 'react-native';

/**
 * React Native's Alert does nothing in a browser, so on web it is replaced with
 * the browser's own dialogs. CoDo's alerts have at most two buttons - one
 * "cancel" plus one action - which maps onto window.confirm:
 *   OK -> the action button, Cancel -> the cancel button.
 * A single-button (or no-button) alert becomes window.alert.
 */
export function installWebAlert(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;

  Alert.alert = (title: string, message?: string, buttons?: AlertButton[]) => {
    const text = [title, message].filter(Boolean).join('\n\n');
    const list = buttons ?? [];
    const cancel = list.find((button) => button.style === 'cancel');
    const actions = list.filter((button) => button !== cancel);

    if (actions.length === 0 || (actions.length === 1 && !cancel)) {
      window.alert(text);
      (actions[0] ?? cancel)?.onPress?.();
      return;
    }

    // The last non-cancel button is the main action (e.g. "Delete list").
    const action = actions[actions.length - 1]!;
    const confirmed = window.confirm(`${text}\n\nOK = ${action.text ?? 'Continue'}`);
    if (confirmed) action.onPress?.();
    else cancel?.onPress?.();
  };
}
