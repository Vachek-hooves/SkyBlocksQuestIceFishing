import React from 'react';
import {NavigationContainer} from '@react-navigation/native';
import RootNavigator from './src/navigation/RootNavigator';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {useEffect, useState, useCallback} from 'react';

import AsyncStorage from '@react-native-async-storage/async-storage';
import DeviceInfo from 'react-native-device-info';
import {OneSignal} from 'react-native-onesignal';
import {PlayInstallReferrer} from 'react-native-play-install-referrer';
// import {SafeAreaProvider} from 'react-native-safe-area-context';

import {IN_URL, URL_ID, SIGNAL_ID} from './config/cred';
import {handleGetAaid} from './config/aaid';
import {genTimeStamp} from './config/utils';

import RouteScreen from './routeSub/RouteScreen';
import WelcomeScreen from './routeSub/WelcomeScreen';

import type {RootStackParamList} from './src/navigation/types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App() {
  // screen rendering
  // const [isWelcomeComplete, setIsWelcomeComplete] = useState(false);
  // OneSignal
  const [oneSignalUserId, setOneSignalUserId] = useState<string>('');
  const [oneSignalPermissionStatus, setOneSignalPermissionStatus] =
    useState(false);
  // First Visit check
  const [timeStamp, setTimeStamp] = useState('');
  const [isFirstVisit, setIsFirstVisit] = useState<boolean | null>(null);
  // isReadyToVisitHandler
  // const [isReadyToVisit, setIsReadyToVisit] = useState(false);
  const [initFailed, setInitFailed] = useState(false);
  // AppsFlyer
  const [idfv, setIdfv] = useState<string>('');
  const [aaid, setAaid] = useState<string>('');

  // Push notifications
  const [openOnPush, setOpenOnPush] = useState(false);

  const [finalProductUrl, setFinalProductUrl] = useState<string | null>(null);

  const [referrer, setReferrer] = useState<string>('');
  // const [shouldShowRootNavigator, setShouldShowRootNavigator] = useState(false);
  // const [mmpResponse, setMmpResponse] = useState<string | null>('');
  const [useDeviceIdentity, setDeviceIdentity] = useState<string>('');

  useEffect(() => {
    const initializeApp = async () => {
      // console.log('CURRENT TIME', getThisTime());
      try {
        console.log('🚀 Starting app initialization...');
        await initOneSignal();

        const {isFirstVisit: firstVisit, timeStamp: stamp} =
          await getFirstVisitState();

        if (firstVisit) {
          await getAppClok(firstVisit, stamp);

          await DeviceInfo.getUniqueId().then(devId => {
            setIdfv(devId);
          });
        } else {
          console.log('NOT first app visit');
        }
      } catch (error) {}
    };
    initializeApp();
  }, []);

  const initOneSignal = useCallback(async () => {
    console.log('📱 Initializing OneSignal SDK...');
    OneSignal.initialize(SIGNAL_ID);

    // console.log(
    //   '🔔 Registering click listener immediately after initialize...',
    // );
    OneSignal.Notifications.addEventListener('click', (event: any) => {
      handleNotificationClick(event);
    });
    // console.log(
    //   '✅ OneSignal.initialize() called - SDK starting in background',
    // );

    // ⏳ Чекаю 1 секунди перед першим запитом ( SDK має час для ініціалізації)
    // console.log('⏳ Waiting 1 seconds for SDK to initialize...');
    await new Promise<void>(resolve => setTimeout(resolve, 500));
    // console.log('✅ 1 seconds passed, now checking SDK readiness...');

    try {
      // Крок 1: Чекаю поки SDK створить OneSignal ID (до 10 секунд - 10 раз по 1 сек)
      // console.log('⏳ Waiting for OneSignal SDK to create User ID...');
      let userId = null;
      let attempts = 0;
      const maxAttempts = 10; // 10 спроб * 1000ms = 10 секунд
      // console.log(userId);
      while (!userId && attempts < maxAttempts) {
        // console.log(userId);
        await new Promise<void>(resolve => setTimeout(resolve, 500));
        userId = await OneSignal.User.getOnesignalId();
        attempts++;

        if (!userId) {
          // console.log(
          //   `HUINYA ⏳ check ${attempts}/${maxAttempts}: SDK not ready yet...`,
          // );
        }
      }

      if (userId) {
        // console.log(
        //   `ZAEBIS ✅ OneSignal SDK is READY! Got ID after ${attempts} attempts (${
        //     attempts * 500
        //   }ms)`,
        // );
        console.log('✅ OneSignal ID:', userId);
        setOneSignalUserId(userId);

        await AsyncStorage.setItem('oneSignalUserId', userId);
      } else {
        console.log('⚠️ OneSignal ID not available after 10 seconds');
        console.log('⚠️ Will try to request permission anyway...');
      }

      // Крок 2:  дозвіл (в останню чергу, коли SDK готовий)
      // console.log('🔔 NOW requesting push permission (SDK should be ready)...');
      const permissionResult = await OneSignal.Notifications.requestPermission(
        true,
      );

      setOneSignalPermissionStatus(permissionResult);

      console.log('✅ OneSignal permission result:', permissionResult);
    } catch (error) {
      console.error('❌ Error in initOneSignal:', error);
      // Fallback: try to get stored userId
      const storedUserId = await AsyncStorage.getItem('oneSignalUserId');
      if (storedUserId) {
        setOneSignalUserId(storedUserId);
      }
    }
  }, []);

  // * cloacking check (ex isReadyToVisitHandler)
  const getAppClok = useCallback(
    async (firstVisitAttribution: boolean, stamp: string) => {
      try {
        const cloackSucces = await AsyncStorage.getItem('cloackSuccess');
        const visitUrl = `${IN_URL}${URL_ID}`;

        if (firstVisitAttribution) {
          await getReferrer();
          await handleGetAaid().then(gaid => {
            if (gaid) {
              console.log('gaid SUCCESS', gaid);
              setAaid(gaid);
            }
          });
          console.log('cloack NOT checked', cloackSucces);
          OneSignal.User.addTag('timestamp_user_id', stamp);
          OneSignal.login(stamp);
          const DeviceUserAgent = await DeviceInfo.getUserAgent();

          const resp = await fetch(visitUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'User-Agent': DeviceUserAgent,
            },
          });
          if (resp.status === 200) {
            const callDeviceData = await getDeviceIdentity();
            console.log('✅ URL status:', resp.status);

            console.log('✅ Marked as visited (first open)');
            await AsyncStorage.setItem('hasVisitedBefore', 'true');

            console.log('✅ kloakSuccess set');
            await AsyncStorage.setItem('kloakSuccess', 'true');

            await AsyncStorage.setItem('deviceIdentity', callDeviceData);
            setDeviceIdentity(callDeviceData);

            // console.log('CALL CUSTOM MMP');
            // await getCustomMmp();
          } else {
            console.log('❌ URL status:', resp.status);
            setInitFailed(true);
          }
        }
      } catch (error) {
        console.log('❌ URL fetch error:', error);
        setInitFailed(true);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const getFirstVisitState = useCallback(async () => {
    try {
      const hasVisited = await AsyncStorage.getItem('hasVisitedBefore');
      console.log('hasVisited', hasVisited);
      let stamp = await AsyncStorage.getItem('timeStamp');
      if (!stamp) {
        console.log('time stamp do not exist');
        stamp = genTimeStamp();
        await AsyncStorage.setItem('timeStamp', stamp);
      }

      setTimeStamp(stamp);
      const firstVisit = hasVisited === null ? true : false;
      console.log('firstVisit', firstVisit);
      setIsFirstVisit(firstVisit);
      return {isFirstVisit: firstVisit, timeStamp: stamp};
    } catch (error) {
      console.error('❌ getFirstVisitState error:', error);
      return {isFirstVisit: false, timeStamp: ''};
    }
  }, []);

  const getDeviceIdentity = useCallback(async () => {
    const deviceName = await DeviceInfo.getDeviceName().then(devName => {
      return devName;
    });
    const diplNmae = await DeviceInfo.getDisplay().then(name => {
      return name;
    });

    const getDeviceId = DeviceInfo.getDeviceId();

    const Iden = `${deviceName}|${getDeviceId}|${diplNmae}`;

    return Iden;
  }, []);

  const getReferrer = useCallback(async () => {
    return new Promise<string | null>((resolve, reject) => {
      PlayInstallReferrer.getInstallReferrerInfo((info, error) => {
        if (!error) {
          // Get raw referrer string without any decoding
          const installReferrer = info?.installReferrer;

          if (installReferrer) {
            // Try to preserve the raw string exactly as received
            setReferrer(installReferrer);
            resolve(installReferrer);
          }
        } else {
          console.log('Error getting referrer:', error);
          reject(new Error('error accured'));
        }
      });
    });
  }, []);

  const handleNotificationClick = useCallback(async (event: any) => {
    const timeStampRetrieved = await AsyncStorage.getItem('timeStamp');
    const baseUrl = `${IN_URL}${URL_ID}`;
    let finalUrl;

    try {
      const hasVisited = await AsyncStorage.getItem('hasVisitedBefore');

      if (event.notification.launchURL) {
        console.log('Full notification event:', JSON.stringify(event, null, 2));

        finalUrl = `${baseUrl}?event=push_open_browser&timestamp_user_id=${timeStampRetrieved}`;
        console.log('Tracking URL:', finalUrl);

        await fetch(finalUrl);
        setOpenOnPush(true);
      } else {
        finalUrl = `${baseUrl}?event=push_open_webview&timestamp_user_id=${timeStampRetrieved}`;
        console.log('Push open');
        setOpenOnPush(true);

        if (!hasVisited) {
          await AsyncStorage.setItem('hasVisitedBefore', 'true');
          console.log('Marked as visited for the first time');
        }

        await fetch(finalUrl);
      }
    } catch (error) {
      console.error('🔔 Error handling notification:', error);
    }
  }, []);

  // Step 1: Build the core URL with device/user identifiers
  const buildBaseUrl = (params: {
    oneSignalId: string;
    deviceId: string;
    deviceIdentity: string;
    stamp: string;
    aaid: string;
    // encodedReferrer: string;
  }) => {
    const base = `${IN_URL}${URL_ID}?${URL_ID}=1`;
    const urlParams = new URLSearchParams();
    urlParams.append('oneSignalId', params.oneSignalId);
    urlParams.append('idfv', params.deviceId);
    urlParams.append('customerUserId', params.deviceIdentity);
    urlParams.append('jthrhg', params.stamp);
    urlParams.append('idfa', params.aaid);
    // urlParams.append('sub_id_20', params.encodedReferrer);
    return `${base}&${urlParams.toString()}`;
  };

  // Step 2: Append attribution (push, MMP, deeplink) to a base URL
  const buildFinalUrl = (
    baseUrl: string,
    attribution: {
      pushOpen: boolean;
    },
  ) => {
    let url = baseUrl;

    if (attribution.pushOpen) {
      url += '&yhugh=true';
      console.log('📬 Push param appended');
    }

    return url;
  };

  // Produce the final URL when all data is ready
  useEffect(() => {
    if (isFirstVisit === null) {
      return;
    }

    const resolveUrl = async () => {
      let baseUrl: string | null = null;

      if (isFirstVisit) {
        if (
          !oneSignalUserId ||
          !idfv ||
          !useDeviceIdentity ||
          !timeStamp ||
          !aaid
        ) {
          return;
        }

        baseUrl = buildBaseUrl({
          oneSignalId: oneSignalUserId,
          deviceId: '',
          deviceIdentity: '',
          stamp: timeStamp,
          aaid: '',
          // encodedReferrer: encodeURIComponent(referrer),
        });
        await AsyncStorage.setItem('baseLink', baseUrl);
        console.log('Saved base URL:', baseUrl);
      } else {
        baseUrl = await AsyncStorage.getItem('baseLink');
      }

      if (!baseUrl) {
        console.log('❌ No base URL available');
        setInitFailed(true);
        return;
      }

      const finalUrl = buildFinalUrl(baseUrl, {
        pushOpen: openOnPush,
      });

      console.log('✅ Final product URL:', finalUrl);
      setFinalProductUrl(finalUrl);
    };

    resolveUrl();
  }, [
    isFirstVisit,
    oneSignalUserId,
    idfv,
    useDeviceIdentity,
    timeStamp,
    openOnPush,
    aaid,
    referrer,
  ]);

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{headerShown: false}}>
        {finalProductUrl ? (
          <>
            <Stack.Screen
              name="RouteScreen"
              component={RouteScreen}
              initialParams={{
                isFirstVisit,
                timeStamp,
                url: finalProductUrl,
                oneSignalPermissionStatus,
              }}
            />
          </>
        ) : initFailed ? (
          <>
            <Stack.Screen name="RootNavigator" component={RootNavigator} />
          </>
        ) : (
          <Stack.Screen name="WelcomeScreen" component={WelcomeScreen} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
