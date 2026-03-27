import React from 'react';
import { View, Text } from 'react-native';
import { LETTERS } from '@/src/features/contacts';
import { contactsStyles } from '@/src/features/contacts';

type ContactLetterIndexProps = {
  letterBlockRef: React.RefObject<View | null>;
  letterToSectionIdx: Record<string, number>;
  activeLetter: string | null;
  onLetterBlockLayout: (e: import('react-native').LayoutChangeEvent) => void;
  onLetterIndexTouch: (e: import('react-native').GestureResponderEvent) => void;
  onLetterIndexRelease: () => void;
};

export function ContactLetterIndex({
  letterBlockRef,
  letterToSectionIdx,
  activeLetter,
  onLetterBlockLayout,
  onLetterIndexTouch,
  onLetterIndexRelease,
}: ContactLetterIndexProps) {
  return (
    <View
      style={contactsStyles.letterIndex}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={onLetterIndexTouch}
      onResponderMove={onLetterIndexTouch}
      onResponderRelease={onLetterIndexRelease}
    >
      <View ref={letterBlockRef as React.RefObject<View>} onLayout={onLetterBlockLayout} style={contactsStyles.letterBlock}>
        {LETTERS.map((letter) => {
          const hasLetter = letterToSectionIdx[letter] !== undefined;
          const isActive = activeLetter === letter;
          return (
            <View key={letter} style={contactsStyles.letterItem} pointerEvents="none">
              <Text
                style={[
                  contactsStyles.letterText,
                  !hasLetter && contactsStyles.letterTextInactive,
                  isActive && contactsStyles.letterTextActive,
                ]}
              >
                {letter}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}
