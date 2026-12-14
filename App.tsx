import { useEffect } from 'react';
import { AppState } from 'react-native';
import { DefaultTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import {
  createNativeStackNavigator,
  type NativeStackScreenProps,
} from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { processItemDrafts } from './src/lib/itemDrafts';
import { processPendingUploads } from './src/lib/pendingUploads';
import type { RootStackParamList } from './src/navigation/types';
import { BillReviewScreen } from './src/screens/BillReviewScreen';
import { EditItemsScreen } from './src/screens/EditItemsScreen';
import { HomeScreen } from './src/screens/HomeScreen';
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

export default function App() {
  useEffect(() => {
    const run = () => {
      void processPendingUploads();
      void processItemDrafts();
    };

    run();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') run();
    });
    return () => subscription.remove();
  }, []);

  return (
    <SafeAreaProvider>
      <NavigationContainer theme={navigationTheme}>
        <StatusBar style="dark" />
        <Stack.Navigator
          screenOptions={{
            headerShadowVisible: false,
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.text,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
          <Stack.Screen
            name="NewBill"
            component={NewBillRoute}
            options={{ title: 'Tagihan baru' }}
          />
          <Stack.Screen
            name="BillReview"
            component={BillReviewScreen}
            options={{ title: 'Hasil struk' }}
          />
          <Stack.Screen
            name="EditItems"
            component={EditItemsScreen}
            options={{ title: 'Edit item' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
