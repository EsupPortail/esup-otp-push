import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {Text, TouchableOpacity} from 'react-native';
import HomeScreen from '../src/screens/HomeScreen';

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({navigate: jest.fn()}),
  useTheme: () => ({
    colors: {background: '#fff', border: '#ddd', card: '#fff', primary: '#123'},
    dark: false,
  }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({bottom: 0}),
}));
jest.mock('react-native-nfc-manager', () => ({
  __esModule: true,
  default: {isSupported: jest.fn().mockResolvedValue(false)},
}));
jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'Icon');
jest.mock('../src/hooks/useDeepLinking', () => () => {});
jest.mock('../src/stores/useBrowserStore', () => ({
  browserManager: {
    setUrl: jest.fn(),
    show: jest.fn(),
  },
}));
jest.mock('../src/stores/useNfcStore', () => ({
  useNfcStore: () => ({establishments: []}),
}));
jest.mock('../src/stores/useTotpStore', () => ({
  useTotpStore: () => ({totpObjects: {}}),
}));
jest.mock('../src/stores/useOtpServersStore', () => ({
  useOtpServersStore: () => ({otpServers: {}}),
}));
jest.mock('../src/screens/NfcScreen', () => () => null);
jest.mock('../src/screens/TotpScreen', () => () => null);
jest.mock('../src/screens/PushScreen', () => () => null);
jest.mock('../src/screens/EmptyScreen', () => {
  const ReactModule = require('react');
  const {Text: NativeText, TouchableOpacity: NativeTouchableOpacity} =
    require('react-native');

  return ({setIsActionSheetOpen}) =>
    ReactModule.createElement(
      NativeTouchableOpacity,
      {onPress: () => setIsActionSheetOpen(true)},
      ReactModule.createElement(NativeText, null, 'Ajouter une méthode'),
    );
});
jest.mock('../src/components/CustomActionSheet', () => {
  const ReactModule = require('react');
  const {Text: NativeText, TouchableOpacity: NativeTouchableOpacity} =
    require('react-native');

  return ({visible, actions, onClose}) =>
    visible
      ? ReactModule.createElement(
          ReactModule.Fragment,
          null,
          ...actions.map(action =>
            ReactModule.createElement(
              NativeTouchableOpacity,
              {
                key: action.label,
                onPress: () => {
                  action.onPress();
                  onClose();
                },
              },
              ReactModule.createElement(NativeText, null, action.label),
            ),
          ),
        )
      : null;
});

const {browserManager} = require('../src/stores/useBrowserStore');

describe('quick activation from HomeScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('opens the sheet without resetting the current manager URL', async () => {
    let renderer;

    await act(async () => {
      renderer = ReactTestRenderer.create(<HomeScreen />);
    });

    const addButton = renderer.root
      .findAllByType(TouchableOpacity)
      .find(node =>
        node
          .findAllByType(Text)
          .some(text => text.props.children === 'Ajouter une méthode'),
      );

    await act(async () => {
      addButton.props.onPress();
    });

    const quickActivation = renderer.root
      .findAllByType(TouchableOpacity)
      .find(node =>
        node
          .findAllByType(Text)
          .some(text => text.props.children === 'Activation rapide'),
      );

    expect(quickActivation).toBeDefined();

    await act(async () => {
      quickActivation.props.onPress();
    });

    expect(browserManager.setUrl).not.toHaveBeenCalled();
    expect(browserManager.show).toHaveBeenCalledTimes(1);
  });
});
