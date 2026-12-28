import { useEffect } from 'react';
import { AppState, Platform, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  DefaultTheme,
  NavigationContainer,
  type LinkingOptions,
  type Theme,
} from '@react-navigation/native';
import {
  createNativeStackNavigator,
  type NativeStackScreenProps,
} from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { processAssignmentDrafts } from './src/lib/assignmentDrafts';
import { processChargeDrafts } from './src/lib/chargeDrafts';
import { processItemDrafts } from './src/lib/itemDrafts';
import { processParticipantDrafts } from './src/lib/participantDrafts';
import { processPendingDeletions } from './src/lib/pendingDeletions';
import { processPendingUploads } from './src/lib/pendingUploads';
import type { RootStackParamList } from './src/navigation/types';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { AssignItemsScreen } from './src/screens/AssignItemsScreen';
import { BillReviewScreen } from './src/screens/BillReviewScreen';
import { EditChargesScreen } from './src/screens/EditChargesScreen';
import { EditItemsScreen } from './src/screens/EditItemsScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { ParticipantsScreen } from './src/screens/ParticipantsScreen';
import { ReprocessScreen } from './src/screens/ReprocessScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { SharedBillScreen } from './src/screens/SharedBillScreen';
import { SplitSummaryScreen } from './src/screens/SplitSummaryScreen';
import { NewBillScreen } from './src/screens/NewBillScreen';
import { colors } from './src/theme';

const Stack = createNativeStackNavigator<RootStackParamList>();

function NewBillRoute({ navigation }: NativeStackScreenProps<RootStackParamList, 'NewBill'>) {
  return (
    <NewBillScreen
      onExtracted={(billId) => navigation.navigate('BillReview', { billId })}
    />
  );
}

const navigationTheme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
    primary: colors.primary,
  },
};

const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [],
  config: {
    screens: {
      Home: '',
      NewBill: 'scan',
      Settings: 'settings',
      SharedBill: 's/:token',
      BillReview: 'bill/:billId',
      EditItems: 'bill/:billId/items',
      EditCharges: 'bill/:billId/charges',
      Reprocess: 'bill/:billId/reprocess',
      Participants: 'bill/:billId/participants',
      AssignItems: 'bill/:billId/assign',
      SplitSummary: 'bill/:billId/summary',
    },
  },
};

export default function App() {
  useEffect(() => {
    const run = async () => {
      await processPendingUploads();
      await processItemDrafts();
      await processChargeDrafts();
      await processParticipantDrafts();
      await processAssignmentDrafts();
      await processPendingDeletions();
    };

    void run();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') run();
    });
    return () => subscription.remove();
  }, []);

  const appContent = (
    <ErrorBoundary>
      <SafeAreaProvider>
        <NavigationContainer theme={navigationTheme} linking={linking}>
        <StatusBar style="dark" />
        <Stack.Navigator
          screenOptions={({ navigation, route }) => ({
            headerShadowVisible: false,
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.text,
            contentStyle: { backgroundColor: colors.background },
            headerLeft:
              Platform.OS === 'web' && !navigation.canGoBack() && route.name !== 'Home'
                ? () => (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Kembali"
                      onPress={() => {
                        const billId = (route.params as { billId?: unknown } | undefined)
                          ?.billId;
                        if (typeof billId === 'string' && route.name !== 'BillReview') {
                          navigation.navigate('BillReview', { billId });
                        } else {
                          navigation.navigate('Home');
                        }
                      }}
                      style={styles.fallbackBack}
                    >
                      <Ionicons name="arrow-back" size={22} color={colors.text} />
                    </Pressable>
                  )
                : undefined,
          })}
        >
          <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
          <Stack.Screen
            name="NewBill"
            component={NewBillRoute}
            options={{ title: 'Scan Struk' }}
          />
          <Stack.Screen
            name="BillReview"
            component={BillReviewScreen}
            options={{ title: 'Review Struk' }}
          />
          <Stack.Screen
            name="EditItems"
            component={EditItemsScreen}
            options={{ title: 'Edit item' }}
          />
          <Stack.Screen
            name="EditCharges"
            component={EditChargesScreen}
            options={{ title: 'Koreksi biaya' }}
          />
          <Stack.Screen
            name="Reprocess"
            component={ReprocessScreen}
            options={{ title: 'Proses ulang foto' }}
          />
          <Stack.Screen
            name="Participants"
            component={ParticipantsScreen}
            options={{ title: 'Peserta' }}
          />
          <Stack.Screen
            name="AssignItems"
            component={AssignItemsScreen}
            options={{ title: 'Bagi Pesanan' }}
          />
          <Stack.Screen
            name="SplitSummary"
            component={SplitSummaryScreen}
            options={{ title: 'Ringkasan Tagihan' }}
          />
          <Stack.Screen
            name="Settings"
            component={SettingsScreen}
            options={{ title: 'Pengaturan', headerShown: false }}
          />
          <Stack.Screen
            name="SharedBill"
            component={SharedBillScreen}
            options={{ title: 'Tagihan Bersama', headerShown: false }}
          />
        </Stack.Navigator>
        </NavigationContainer>
      </SafeAreaProvider>
    </ErrorBoundary>
  );

  if (Platform.OS === 'web') {
    return <View style={styles.webShell}>{appContent}</View>;
  }

  return appContent;
}

const styles = StyleSheet.create({
  webShell: {
    flex: 1,
    backgroundColor: colors.background,
  },
  fallbackBack: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
});
