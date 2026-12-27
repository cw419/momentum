import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearSessionFocusNote,
  consumePendingStartFocusNote,
  getLastCompletionNote,
  getSessionFocusNote,
  setPendingStartFocusNote,
  setSessionFocusNote,
} from '../sessionFocusNote';

describe('sessionFocusNote', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('persists, updates, and clears active session focus notes', () => {
    setSessionFocusNote('session-1', '  精读 R1 第 3 节  ');
    expect(getSessionFocusNote('session-1')).toBe('精读 R1 第 3 节');

    setSessionFocusNote('session-1', '   ');
    expect(getSessionFocusNote('session-1')).toBe('');

    setSessionFocusNote('session-1', '整理实验表格');
    clearSessionFocusNote('session-1');
    expect(getSessionFocusNote('session-1')).toBe('');
  });

  it('stores and consumes pending start focus note once', () => {
    setPendingStartFocusNote('chain-1', '写完方法论草稿');
    expect(consumePendingStartFocusNote('chain-1')).toBe('写完方法论草稿');
    expect(consumePendingStartFocusNote('chain-1')).toBe('');
  });

  it('returns the latest successful completion note for a chain', () => {
    const history = [
      {
        chainId: 'chain-1',
        completedAt: new Date('2026-12-25T10:00:00Z'),
        duration: 50,
        wasSuccessful: true,
        description: '较早记录',
      },
      {
        chainId: 'chain-1',
        completedAt: new Date('2026-12-26T10:00:00Z'),
        duration: 50,
        wasSuccessful: false,
        description: '失败记录应忽略',
      },
      {
        chainId: 'chain-1',
        completedAt: new Date('2026-12-26T12:00:00Z'),
        duration: 50,
        wasSuccessful: true,
        description: '最新推进：读完第 3 节',
      },
      {
        chainId: 'chain-2',
        completedAt: new Date('2026-12-27T12:00:00Z'),
        duration: 30,
        wasSuccessful: true,
        description: '其他链记录',
      },
    ];

    expect(getLastCompletionNote(history, 'chain-1')).toBe(
      '最新推进：读完第 3 节',
    );
    expect(
      getLastCompletionNote(
        [
          {
            chainId: 'chain-legacy',
            completedAt: new Date('2026-12-27T12:00:00Z'),
            duration: 30,
            wasSuccessful: true,
            description: 'UI&#x2F;UX &quot;v2&quot; &lt;ok&gt; it&#x27;s done',
          },
        ],
        'chain-legacy',
      ),
    ).toBe('UI/UX "v2" <ok> it\'s done');
    expect(getLastCompletionNote(history, 'chain-missing')).toBeUndefined();
  });
});
