import React, { useState } from 'react';
import { SafeAreaView, StatusBar, StyleSheet } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useLetters } from './src/ui/useLetters';
import { PostScreen } from './src/ui/PostScreen';
import { EMPTY_DRAFT, type WriteDraft } from './src/ui/draft';
import { toCards } from './src/lib/view';
import { now } from './src/infra/clock';
import { colors } from './src/ui/theme';

// アプリを開いている間も通知を出す
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export type Screen =
  | { name: 'post' }
  | { name: 'write'; draft: WriteDraft }
  // 封じる確認画面まで来た時点で開封日は決まっている
  | { name: 'seal'; draft: WriteDraft & { openAt: Date } }
  | { name: 'letter'; id: string }
  | { name: 'settings' };

export default function App() {
  const api = useLetters();
  const [screen, setScreen] = useState<Screen>({ name: 'post' });
  const cards = toCards(api.letters, now());

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" />
      {screen.name === 'post' && (
        <PostScreen
          cards={cards}
          saveFailed={api.saveFailed}
          brokenCount={api.brokenCount}
          onWrite={() => setScreen({ name: 'write', draft: EMPTY_DRAFT })}
          onSelect={(id) => setScreen({ name: 'letter', id })}
          onSettings={() => setScreen({ name: 'settings' })}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
});
