export type RootStackParamList = {
  Loader: undefined;
  Onboarding: undefined;
  Menu: undefined;

  GameCategory: undefined;
  GameRelaxMode: {categoryId?: string} | undefined;
  GameGoalMode: {categoryId?: string} | undefined;

  Progress: undefined;
  Quest: undefined;
  CollectionNoData: undefined;
  About: undefined;

  RouteScreen: {
    isFirstVisit: boolean | null;
    timeStamp: string;
    url: string;
    oneSignalPermissionStatus: boolean;
  };
  RootNavigator: undefined;
  WelcomeScreen: undefined;
};
