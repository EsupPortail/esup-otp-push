import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {Text, TouchableOpacity} from 'react-native';
import {ManagerChooser} from '../src/screens/MethodsScreen';

jest.mock('../src/utils/getSyncStatus', () => ({getSyncStatus: jest.fn()}));
jest.mock('../src/services/browserService', () => ({
  getDomainFromBaseUrl: jest.fn(),
  syncHandlers: {},
}));
jest.mock('../src/services/auth', () => ({showToast: jest.fn()}));
jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'Icon');
jest.mock('react-native-vector-icons/MaterialIcons', () => 'MaterialIcon');
jest.mock('react-native-svg', () => ({SvgUri: () => null}));
jest.mock('react-native-gesture-handler', () => {
  const {ScrollView} = require('react-native');
  return {ScrollView};
});
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const ReactModule = require('react');
  return ({children}) => ReactModule.createElement(ReactModule.Fragment, null, children);
});
jest.mock('../src/stores/useBrowserStore', () => ({
  browserManager: {
    setUrl: jest.fn(),
    show: jest.fn(),
  },
}));
jest.mock('../src/stores/useManagersStore', () => {
  const loadManagers = jest.fn();
  const managers = [
    {name: 'Université Zêta', url: 'https://zeta.example/login'},
    {name: 'Université Alpha', url: 'https://alpha.example/login'},
  ];

  return {
    useManagersStore: () => ({managers, loadManagers}),
    __mocks: {loadManagers},
  };
});

const {browserManager} = require('../src/stores/useBrowserStore');
const {__mocks: managerStoreMocks} = require('../src/stores/useManagersStore');

describe('quick activation manager chooser', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('loads managers and opens the selected manager', async () => {
    let renderer;

    await act(async () => {
      renderer = ReactTestRenderer.create(<ManagerChooser />);
    });

    expect(managerStoreMocks.loadManagers).toHaveBeenCalledTimes(1);

    const selectedManager = renderer.root
      .findAllByType(TouchableOpacity)
      .find(node =>
        node
          .findAllByType(Text)
          .some(text => text.props.children === 'Université Alpha'),
      );

    expect(selectedManager).toBeDefined();

    await act(async () => {
      selectedManager.props.onPress();
    });

    expect(browserManager.setUrl).toHaveBeenCalledWith(
      'https://alpha.example/login',
    );
    expect(browserManager.show).toHaveBeenCalledTimes(1);
  });
});
