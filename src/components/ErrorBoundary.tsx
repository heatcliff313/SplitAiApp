import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

type Props = { children: React.ReactNode };
type State = { error: Error | null };

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('PatunganAI render error:', error);
  }

  render() {
    if (this.state.error) {
      return (
        <View style={styles.container}>
          <Text style={styles.title}>Aplikasi gagal dimuat</Text>
          <Text style={styles.message}>
            Kirimkan pesan di bawah ini agar masalahnya bisa diperbaiki.
          </Text>
          <Text selectable style={styles.error}>
            {this.state.error.message}
          </Text>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    padding: 24,
    justifyContent: 'center',
    gap: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  message: {
    fontSize: 14,
    lineHeight: 21,
    color: '#64748B',
  },
  error: {
    fontSize: 12,
    lineHeight: 18,
    color: '#B91C1C',
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    padding: 12,
  },
});
