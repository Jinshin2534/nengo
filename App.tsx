import React, { useEffect, useState } from 'react';
import { AppState, SafeAreaView, StatusBar, StyleSheet } from 'react-native';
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

  /**
   * 開封時刻をまたいだことにアプリが気づくための描き直し。
   *
   * cards はレンダリング時の now() から作られるので、何も起こさないと
   * 時刻が過ぎても「封をした手紙」のままになる。アプリを常駐させたまま、
   * あるいは背面から戻しただけでは JS の文脈が生き残るので再描画されず、
   * 「アプリを開けば開封できる手紙が必ず目の前に出る」という約束が破れる。
   * 前面復帰時と、開いているあいだ一定間隔で描き直す。
   */
  const [, setTick] = useState(0);
  useEffect(() => {
    const bump = () => setTick((t) => t + 1);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') bump();
    });
    const timer = setInterval(bump, 30_000);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, []);

  const cards = toCards(api.letters, now());
  const [notificationsAllowed, setNotificationsAllowed] = useState(false);

  // 読み込みが終わる前に描くと、手紙があるのに「まだ手紙がありません」が
  // 一瞬出る。このアプリが唯一約束していることの真逆を最初に見せてしまう
  if (!api.ready) {
    return (
      <SafeAreaView style={styles.root}>
        <StatusBar barStyle="light-content" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" />
      {screen.name === 'post' && (
        <PostScreen
          cards={cards}
          saveFailed={api.saveFailed}
          brokenCount={api.brokenCount}
          storageUnreadable={api.storageUnreadable}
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
            // 封じる直前に許可を求める（拒否されても封じられる）。
            // ここで投げると確認画面に進めないまま無反応になるので、必ず受ける
            try {
              setNotificationsAllowed(await notify.requestPermission());
            } catch {
              setNotificationsAllowed(false);
            }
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
