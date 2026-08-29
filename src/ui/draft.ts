export type WriteDraft = {
  title: string;
  body: string;
  openAt: Date | null;
  /** どのプリセットで選んだか。日付ピッカーで選んだ場合は null */
  presetLabel: string | null;
};

export const EMPTY_DRAFT: WriteDraft = {
  title: '',
  body: '',
  openAt: null,
  presetLabel: null,
};
