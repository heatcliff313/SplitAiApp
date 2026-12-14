import { StyleSheet, Text, View } from 'react-native';

import { typography } from '../../theme';

const PALETTES = [
  { background: '#ECFDF5', text: '#047857' },
  { background: '#EFF6FF', text: '#1D4ED8' },
  { background: '#FFF7ED', text: '#C2410C' },
  { background: '#F5F3FF', text: '#6D28D9' },
  { background: '#FDF2F8', text: '#BE185D' },
  { background: '#F0FDFA', text: '#0F766E' },
];

function initialsFor(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function paletteFor(name: string) {
  let hash = 0;
  for (let index = 0; index < name.length; index += 1) {
    hash = (hash * 31 + name.charCodeAt(index)) % 997;
  }
  return PALETTES[hash % PALETTES.length];
}

type AvatarProps = {
  name: string;
  size?: number;
  muted?: boolean;
};

export function Avatar({ name, size = 36, muted = false }: AvatarProps) {
  const palette = paletteFor(name || '?');
  return (
    <View
      accessibilityLabel={`Avatar ${name}`}
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: muted ? '#F1F5F9' : palette.background,
        },
      ]}
    >
      <Text
        style={[
          styles.label,
          {
            color: muted ? '#94A3B8' : palette.text,
            fontSize: Math.max(10, size * 0.32),
          },
        ]}
      >
        {initialsFor(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontWeight: '800',
    letterSpacing: 0.2,
    fontSize: typography.tiny,
  },
});
