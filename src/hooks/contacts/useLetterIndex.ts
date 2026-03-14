import { useCallback, useRef, useState } from 'react';
import {
  SectionList,
  View,
  type LayoutChangeEvent,
  type GestureResponderEvent,
  type NativeTouchEvent,
  Platform,
  StatusBar,
} from 'react-native';
import { LETTERS } from '@/src/features/contacts';

export function useLetterIndex(
  sectionListRef: React.RefObject<SectionList | null>,
  letterToSectionIdx: Record<string, number>
) {
  const letterBlockRef = useRef<View>(null);
  const letterBlockWindow = useRef<{ top: number; height: number; measured: boolean }>({
    top: 0,
    height: 1,
    measured: false,
  });
  const letterBlockLayoutY = useRef(0);
  const [activeLetter, setActiveLetter] = useState<string | null>(null);

  const getSectionIndexForLetter = useCallback(
    (letter: string): number | undefined => {
      let idx = letterToSectionIdx[letter];
      if (idx !== undefined) return idx;
      const letterIdx = LETTERS.indexOf(letter);
      if (letterIdx < 0) return undefined;
      for (let i = letterIdx + 1; i < LETTERS.length; i++) {
        const ii = letterToSectionIdx[LETTERS[i]];
        if (ii !== undefined) return ii;
      }
      for (let i = letterIdx - 1; i >= 0; i--) {
        const ii = letterToSectionIdx[LETTERS[i]];
        if (ii !== undefined) return ii;
      }
      return undefined;
    },
    [letterToSectionIdx]
  );

  const scrollToLetter = useCallback(
    (letter: string) => {
      const sectionIndex = getSectionIndexForLetter(letter);
      if (sectionIndex === undefined || !sectionListRef.current) return;
      sectionListRef.current.scrollToLocation({
        sectionIndex,
        itemIndex: 0,
        viewPosition: 0,
        animated: false,
      });
    },
    [getSectionIndexForLetter, sectionListRef]
  );

  const getLetterFromTouch = useCallback(
    (evt: GestureResponderEvent | { nativeEvent: NativeTouchEvent }) => {
      const nativeEvt = evt.nativeEvent as NativeTouchEvent & { pageY?: number; locationY?: number };
      const { top, height, measured } = letterBlockWindow.current;
      if (height <= 0) return LETTERS[0];

      let relativeYInBlock: number;
      const platformOS = (Platform as any).OS as string;

      const locationY = nativeEvt.locationY;
      if (typeof locationY === 'number') {
        relativeYInBlock = locationY - letterBlockLayoutY.current;
      } else if (measured && typeof nativeEvt.pageY === 'number') {
        let effectiveTop = top;
        if (platformOS === 'android' && typeof StatusBar.currentHeight === 'number') {
          effectiveTop = top + StatusBar.currentHeight;
        }
        relativeYInBlock = nativeEvt.pageY - effectiveTop;
      } else {
        relativeYInBlock = 0;
      }

      relativeYInBlock = Math.max(0, Math.min(height, relativeYInBlock));
      const rawIndex = (relativeYInBlock / height) * LETTERS.length;
      const index = Math.min(LETTERS.length - 1, Math.floor(rawIndex));
      return LETTERS[index];
    },
    []
  );

  const onLetterIndexTouch = useCallback(
    (evt: GestureResponderEvent) => {
      const letter = getLetterFromTouch(evt);
      setActiveLetter(letter);
      scrollToLetter(letter);
    },
    [getLetterFromTouch, scrollToLetter]
  );

  const onLetterIndexRelease = useCallback(() => {
    setActiveLetter(null);
  }, []);

  const onLetterBlockLayout = useCallback((e: LayoutChangeEvent) => {
    letterBlockLayoutY.current = e.nativeEvent.layout.y;
    const doMeasure = () => {
      letterBlockRef.current?.measureInWindow((_x, top, _w, height) => {
        if (height > 0) {
          letterBlockWindow.current = { top, height, measured: true };
        }
      });
    };
    requestAnimationFrame(() => requestAnimationFrame(doMeasure));
  }, []);

  return {
    letterBlockRef,
    activeLetter,
    onLetterIndexTouch,
    onLetterIndexRelease,
    onLetterBlockLayout,
  };
}
