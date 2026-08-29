import React, { useState } from 'react';
import { SafeAreaView, StatusBar, StyleSheet } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useLetters } from './src/ui/useLetters';
import { PostScreen } from './src/ui/PostScreen';
import { WriteScreen } from './src/ui/WriteScreen';
import { SealScreen } from './src/ui/SealScreen';
import { LetterScreen, MissingLetterScreen } from './src/ui/LetterScreen';
import { SettingsScreen } from './src/ui/SettingsScreen';
import { EMPTY_DRAFT, type WriteDraft } from './src/ui/draft';
import { toCards } from './src/lib/view';
import { now } from './src/infra/clock';
import { colors } from './src/ui/theme';
import * as notify from './src/infra/notifications';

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
  const [notificationsAllowed, setNotificationsAllowed] = useState(false);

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
      {screen.name === 'write' && (
        <WriteScreen
          draft={screen.draft}
          onCancel={() => setScreen({ name: 'post' })}
          onNext={async (draft) => {
            // 封じる直前に許可を求める（拒否されても封じられる）
            setNotificationsAllowed(await notify.requestPermission());
            setScreen({ name: 'seal', draft });
          }}
        />
      )}
      {screen.name === 'seal' && (
        <SealScreen
          title={screen.draft.title}
          body={screen.draft.body}
          openAt={screen.draft.openAt}
          budget={api.getBudget()}
          notificationsAllowed={notificationsAllowed}
          // 書き直すときは入力を持ったまま書く画面に戻す
          onBack={() => setScreen({ name: 'write', draft: screen.draft })}
          onSeal={async () => {
            await api.seal({
              title: screen.draft.title,
              body: screen.draft.body,
              openAt: screen.draft.openAt,
            });
            setScreen({ name: 'post' });
          }}
        />
      )}
      {screen.name === 'letter' && (() => {
        const card = cards.find((c) => c.id === screen.id);
        if (!card) return <MissingLetterScreen onBack={() => setScreen({ name: 'post' })} />;
        return (
          <LetterScreen
            card={card}
            onBack={() => setScreen({ name: 'post' })}
            onOpen={() => api.open(card.id)}
          />
        );
      })()}
      {screen.name === 'settings' && (
        <SettingsScreen
          letters={api.letters}
          missingCount={api.missingCount}
          onBack={() => setScreen({ name: 'post' })}
          onReschedule={api.rescheduleMissing}
          onImport={api.applyImport}
          onClearAll={async () => {
            await api.clearAll();
            setScreen({ name: 'post' });
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
});
