import React from 'react';
import { View, Text } from 'react-native';
import { imRoomStyles as s } from './ImRoomStyles';

interface ImRoomUploadProgressProps {
  progress: number;
}

export function ImRoomUploadProgress({ progress }: ImRoomUploadProgressProps) {
  return (
    <View style={s.uploadProgressWrap}>
      <View style={s.uploadProgressBar}>
        <View style={[s.uploadProgressFill, { width: `${progress}%` }]} />
      </View>
      <Text style={s.uploadProgressText}>{progress}%</Text>
    </View>
  );
}
