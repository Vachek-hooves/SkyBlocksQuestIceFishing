import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { RootStackParamList } from './types';

import LoaderScreen from '../screens/LoaderScreen';
import OnboardingScreen from '../screens/OnboardingScreen';
import MenuScreen from '../screens/MenuScreen';

import GameCategoryScreen from '../screens/GameCategoryScreen';
import GameRelaxModeScreen from '../screens/GameRelaxModeScreen';
import GameGoalModeScreen from '../screens/GameGoalModeScreen';

import ProgressScreen from '../screens/ProgressScreen';
import QuestScreen from '../screens/QuestScreen';
import CollectionNoDataScreen from '../screens/CollectionNoDataScreen';
import AboutScreen from '../screens/AboutScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="Loader"
      screenOptions={{ headerShown: false }}
    >
      <Stack.Screen name="Loader" component={LoaderScreen} />
      <Stack.Screen name="Onboarding" component={OnboardingScreen} />
      <Stack.Screen name="Menu" component={MenuScreen} />

      <Stack.Screen name="GameCategory" component={GameCategoryScreen} />
      <Stack.Screen name="GameRelaxMode" component={GameRelaxModeScreen} />
      <Stack.Screen name="GameGoalMode" component={GameGoalModeScreen} />

      <Stack.Screen name="Progress" component={ProgressScreen} />
      <Stack.Screen name="Quest" component={QuestScreen} />
      <Stack.Screen name="CollectionNoData" component={CollectionNoDataScreen} />
      <Stack.Screen name="About" component={AboutScreen} />
    </Stack.Navigator>
  );
}
