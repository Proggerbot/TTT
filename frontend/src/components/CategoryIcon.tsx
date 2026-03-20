import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const iconMap: Record<string, keyof typeof Ionicons.glyphMap> = {
  car: 'car',
  hammer: 'hammer',
  paw: 'paw',
  bed: 'bed',
  gift: 'gift',
  tv: 'tv',
  shirt: 'shirt',
  cart: 'cart',
  football: 'football',
  flower: 'flower',
  default: 'cube',
};

interface Props {
  icon: string;
  size?: number;
  color?: string;
  backgroundColor?: string;
}

export const CategoryIcon: React.FC<Props> = ({
  icon,
  size = 24,
  color = '#4F46E5',
  backgroundColor = '#EEF2FF',
}) => {
  const iconName = iconMap[icon] || iconMap.default;

  return (
    <View style={[styles.container, { backgroundColor, width: size * 2, height: size * 2 }]}>
      <Ionicons name={iconName} size={size} color={color} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
