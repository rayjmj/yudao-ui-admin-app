import React from 'react';
import { Platform, Pressable, Text } from 'react-native';
import { Link } from 'expo-router';
import { openURL } from '@/src/platform/openURL';

export function ExternalLink(
  props: Omit<React.ComponentProps<typeof Link>, 'href'> & { href: string }
) {
  const href = props.href as string;

  if ((Platform.OS as string) === 'harmony') {
    return (
      <Pressable onPress={() => openURL(href)}>
        {typeof props.children === 'string' ? <Text style={[{ color: '#1E6FFF' }]}>{props.children}</Text> : props.children}
      </Pressable>
    );
  }

  return (
    <Link
      target="_blank"
      {...props}
      href={props.href}
      onPress={(e) => {
        if (Platform.OS !== 'web') {
          e.preventDefault();
          openURL(href);
        }
      }}
    />
  );
}
