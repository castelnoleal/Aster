import * as React from 'react';
import {
  Appearance,
  Dimensions,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';

import {observer} from 'mobx-react';
import {isHydrated} from 'mobx-persist-store';
import {NavigationContainer, useIsFocused} from '@react-navigation/native';
import {Provider as PaperProvider} from 'react-native-paper';
import {BottomSheetModalProvider} from '@gorhom/bottom-sheet';
import {createDrawerNavigator} from '@react-navigation/drawer';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {KeyboardProvider} from 'react-native-keyboard-controller';
import {
  gestureHandlerRootHOC,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';

import {asrStore, purchaseStore, ttsStore, uiStore} from './src/store';
import {notices} from './src/services/notices';
import {useTheme} from './src/hooks';
import {useDeepLinking} from './src/hooks/useDeepLinking';
import {useNavigationBarAppearance} from './src/hooks/useNavigationBarAppearance';

import {l10n, initLocale} from './src/locales';
import {L10nContext} from './src/utils';
import {ROUTES} from './src/utils/navigationConstants';

import {
  SidebarContent,
  AsterHeader,
  DocumentReaderHost,
  AppWithMigration,
  TTSSetupSheet,
  DownloadOverlay,
  HubRunSheetHost,
  PlusA11yScope,
  PlusHost,
} from './src/components';
import {
  AutomationBridge,
  BenchmarkRunnerScreen,
  PlusTestFeatureScreen,
  fakeStore,
  plusShipOverride,
} from './src/__automation__';
import {
  ChatScreen,
  ModelsScreen,
  ProjectsScreen,
  SettingsScreen,
  BenchmarkScreen,
  AboutScreen,
  ConnectionsScreen,
} from './src/screens';
import {ForgeScreen} from './src/features/forge/ForgeScreen';
import {StudioScreen} from './src/features/studio/StudioScreen';

import PalsScreen from './src/screens/PalsScreen';
import {Arrive} from './src/components/Motion';
import {OnboardingStack, StoryOverlay} from './src/screens/OnboardingScreens';

// Check if app is in debug mode
const isDebugMode = __DEV__;

// Required only in debug builds, so its code never reaches a release bundle.
const DevToolsScreen: React.ComponentType | null = __DEV__
  ? require('./src/screens/DevToolsScreen').DevToolsScreen
  : null;

if (__E2E__) {
  fakeStore.restore();
  plusShipOverride.restore();
}

const Drawer = createDrawerNavigator();

/** Each page settles into place when it is opened. */
const page = (Screen: React.ComponentType<any>) =>
  gestureHandlerRootHOC(function Page(props: object) {
    const isFocused = useIsFocused();
    return (
      <Arrive style={splashStyles.fill} replay={isFocused} y={10}>
        <Screen {...props} />
      </Arrive>
    );
  });

// Made once: a component made while drawing would lose its state each time.
const pages = {
  ForgeScreen: page(ForgeScreen),
  StudioScreen: page(StudioScreen),
  ChatScreen: page(ChatScreen),
  ProjectsScreen: page(ProjectsScreen),
  PalsScreen: page(PalsScreen),
  ModelsScreen: page(ModelsScreen),
  BenchmarkScreen: page(BenchmarkScreen),
  SettingsScreen: page(SettingsScreen),
  AboutScreen: page(AboutScreen),
  ConnectionsScreen: page(ConnectionsScreen),
};
// Named only inside these conditions, so a release build leaves them out.
const DevToolsPage = __DEV__ && DevToolsScreen ? page(DevToolsScreen) : null;
const BenchmarkRunnerPage = __E2E__ ? page(BenchmarkRunnerScreen) : null;
const PlusTestFeaturePage = __E2E__ ? page(PlusTestFeatureScreen) : null;

const screenWidth = Dimensions.get('window').width;

// Component that handles deep linking - must be inside NavigationContainer
const DeepLinkHandler = () => {
  useDeepLinking();
  return null;
};

// Branches between the OnboardingStack (first-launch flow) and the main
// Drawer.Navigator. Both children mount under the same provider tree —
// switching does NOT remount providers above this point.
//
// The hydration check is belt-and-suspenders. AppWithMigrationWrapper
// already gates render on `isHydrated(uiStore)`, but reading the same
// observable here keeps the contract local and survives refactors of the
// outer gate.
type SwitchPointProps = {drawer: React.ReactNode};
const SwitchPoint: React.FC<SwitchPointProps> = observer(({drawer}) => {
  if (!isHydrated(uiStore)) {
    return null;
  }
  if (!uiStore.hasCompletedOnboarding) {
    return <OnboardingStack />;
  }
  const story = uiStore.isStoryVisible;
  return (
    <>
      <View
        style={splashStyles.fill}
        importantForAccessibility={story ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={story}>
        {drawer}
      </View>
      {story ? <StoryOverlay /> : null}
    </>
  );
});

const App = observer(() => {
  const theme = useTheme();
  useNavigationBarAppearance();
  const currentL10n = l10n[uiStore.language];

  // Initialize locale with the current language
  React.useEffect(() => {
    initLocale(uiStore.language);
  }, []);

  // Initialize TTS store (memory gate + AppState/session listeners).
  // Fire-and-forget: `init()` is idempotent and swallows its own errors.
  React.useEffect(() => {
    ttsStore.init().catch(() => {
      // init() swallows its own errors; catch to satisfy no-floating-promises.
    });
    asrStore.init().catch(() => {
      // init() swallows its own errors; catch to satisfy no-floating-promises.
    });
  }, []);

  React.useEffect(() => notices.start(), []);

  React.useEffect(() => {
    purchaseStore
      .start(__E2E__ ? {store: fakeStore, beforeInit: fakeStore.restore} : {})
      .catch(error => console.warn('Purchase recovery failed:', error));
  }, []);

  return (
    <GestureHandlerRootView style={splashStyles.fill}>
      <StatusBar barStyle={theme.dark ? 'light-content' : 'dark-content'} />
      {__E2E__ ? <AutomationBridge /> : null}
      <SafeAreaProvider>
        <KeyboardProvider statusBarTranslucent navigationBarTranslucent>
          <PaperProvider theme={theme}>
            <L10nContext.Provider value={currentL10n}>
              <NavigationContainer>
                <DeepLinkHandler />
                <PlusA11yScope>
                  <BottomSheetModalProvider>
                    <SwitchPoint
                      drawer={
                        <Drawer.Navigator
                          screenOptions={{
                            header: ({options, route}) => (
                              <AsterHeader
                                title={String(options.title ?? route.name)}
                              />
                            ),
                            drawerStyle: {
                              width: Math.min(300, screenWidth * 0.82),
                              borderTopRightRadius: 16,
                              borderBottomRightRadius: 16,
                              overflow: 'hidden',
                            },
                          }}
                          backBehavior="history"
                          drawerContent={props => (
                            <SidebarContent {...props} />
                          )}>
                          <Drawer.Screen
                            name={ROUTES.CHAT}
                            component={pages.ChatScreen}
                            options={{
                              headerShown: false,
                            }}
                          />
                          <Drawer.Screen
                            name={ROUTES.PROJECTS}
                            component={pages.ProjectsScreen}
                            options={{
                              title: currentL10n.screenTitles.projects,
                            }}
                          />
                          <Drawer.Screen
                            name={ROUTES.PALS}
                            component={pages.PalsScreen}
                            options={{
                              title: currentL10n.screenTitles.pals,
                            }}
                          />
                          <Drawer.Screen
                            name={ROUTES.MODELS}
                            component={pages.ModelsScreen}
                            options={{
                              title: currentL10n.screenTitles.models,
                            }}
                          />
                          <Drawer.Screen
                            name={ROUTES.BENCHMARK}
                            component={pages.BenchmarkScreen}
                            options={{
                              title: currentL10n.screenTitles.benchmark,
                            }}
                          />
                          <Drawer.Screen
                            name={ROUTES.SETTINGS}
                            component={pages.SettingsScreen}
                            options={{
                              title: currentL10n.screenTitles.settings,
                            }}
                          />
                          <Drawer.Screen
                            name={ROUTES.APP_INFO}
                            component={pages.AboutScreen}
                            options={{
                              title: currentL10n.screenTitles.appInfo,
                            }}
                          />

                          <Drawer.Screen
                            name={ROUTES.CONNECTIONS}
                            component={pages.ConnectionsScreen}
                            options={{
                              title: currentL10n.screenTitles.connections,
                            }}
                          />

                          <Drawer.Screen
                            name={ROUTES.FORGE}
                            component={pages.ForgeScreen}
                            options={{title: currentL10n.forge.title}}
                          />
                          <Drawer.Screen
                            name={ROUTES.STUDIO}
                            component={pages.StudioScreen}
                            options={{title: currentL10n.studio.title}}
                          />

                          {/* Only show Dev Tools screen in debug mode */}
                          {isDebugMode && DevToolsPage && (
                            <Drawer.Screen
                              name={ROUTES.DEV_TOOLS}
                              component={DevToolsPage}
                              options={{
                                title: 'Dev Tools',
                              }}
                            />
                          )}

                          {/*
                      E2E-only deep-link-driven benchmark matrix runner.
                      Hidden from the drawer sidebar via
                      drawerItemStyle:{display:'none'}; reachable only by
                      the deep link pocketpal://e2e/benchmark in the e2e
                      flavor build (see useDeepLinking cold-launch effect
                      and android/app/src/e2e/AndroidManifest.xml).
                    */}
                          {__E2E__ && BenchmarkRunnerPage && (
                            <Drawer.Screen
                              name={ROUTES.BENCHMARK_RUNNER}
                              component={BenchmarkRunnerPage}
                              options={{
                                title: 'Benchmark Runner',
                                drawerItemStyle: {display: 'none'},
                              }}
                            />
                          )}
                          {__E2E__ && PlusTestFeaturePage && (
                            <Drawer.Screen
                              name={ROUTES.PLUS_TEST_FEATURE}
                              component={PlusTestFeaturePage}
                              options={{
                                title: 'Plus Test Feature',
                                drawerItemStyle: {display: 'none'},
                              }}
                            />
                          )}
                        </Drawer.Navigator>
                      }
                    />
                    <TTSSetupSheet />
                    <DownloadOverlay />
                    <HubRunSheetHost />
                    <DocumentReaderHost />
                  </BottomSheetModalProvider>
                </PlusA11yScope>
                <PlusHost />
              </NavigationContainer>
            </L10nContext.Provider>
          </PaperProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
});

// Neutral background-only hold, rendered until mobx-persist-store has
// loaded UIStore from AsyncStorage. It is a single full-screen View whose
// only meaningful property is backgroundColor, resolved from the system
// color scheme. Deliberately carries NO branding, NO Text, NO
// SafeAreaProvider, NO insets, and NO spinner: a flat colored View has
// nothing to line up with the native launch screen. The two colours match
// Android's splash_background so the hand-over does not flash.
const splashStyles = StyleSheet.create({
  fill: {flex: 1},
  light: {flex: 1, backgroundColor: '#FFF8F7'},
  dark: {flex: 1, backgroundColor: '#181516'},
});

const HydrationHold = () => (
  <View
    testID="hydration-splash"
    style={
      Appearance.getColorScheme() === 'dark'
        ? splashStyles.dark
        : splashStyles.light
    }
  />
);

// Wrap the App component with AppWithMigration to show migration UI when
// needed. Gates the first render of any theme-consuming subtree on
// mobx-persist-store hydration so persisted `language` and `colorScheme`
// are observed on first paint.
//
// The gate must wrap App itself (App calls useTheme() BEFORE <PaperProvider>
// mounts), so AppWithMigrationWrapper — which sits above App and has no
// theme dependency — is the chosen host. While unhydrated it renders the
// neutral background-only hold above.
const AppWithMigrationWrapper = observer(() => {
  if (!isHydrated(uiStore)) {
    return <HydrationHold />;
  }
  return (
    <AppWithMigration>
      <App />
    </AppWithMigration>
  );
});

export default AppWithMigrationWrapper;
