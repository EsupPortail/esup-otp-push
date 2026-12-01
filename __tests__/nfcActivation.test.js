jest.mock('../src/utils/storage', () => ({storage: {getString: () => null}}));
jest.mock('react-native-device-info', () => ({
  getManufacturer: jest.fn(),
  getModel: jest.fn(),
}));
jest.mock('../src/services/auth', () => ({
  showToast: jest.fn(),
  sync: jest.fn(),
}));
jest.mock('../src/utils/totp', () => ({
  __esModule: true,
  default: {buildEntry: jest.fn()},
}));
jest.mock('../src/stores/useTotpStore', () => ({useTotpStore: {getState: jest.fn()}}));
jest.mock('../src/stores/useNfcStore', () => ({useNfcStore: {getState: jest.fn()}}));
jest.mock('../src/utils/nfcUtils', () => ({canNfcStart: jest.fn()}));
jest.mock('../src/services/nfcService', () => ({scanTagForEstablishment: jest.fn()}));

import {showToast} from '../src/services/auth';
import {useNfcStore} from '../src/stores/useNfcStore';
import {canNfcStart} from '../src/utils/nfcUtils';
import {scanTagForEstablishment} from '../src/services/nfcService';
import {activationNfc} from '../src/services/deeplinkAuthService';

describe('activationNfc', () => {
  const params = {
    url: 'https://manager.example',
    numeroId: 'device-42',
    etablissement: 'Université Test',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'log').mockImplementation(() => {});
    canNfcStart.mockResolvedValue(true);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('adds a new establishment and starts the NFC scan', async () => {
    const addEstablishment = jest.fn();
    useNfcStore.getState.mockReturnValue({
      establishments: [],
      addEstablishment,
    });

    await activationNfc(params);

    expect(addEstablishment).toHaveBeenCalledWith(params);
    expect(canNfcStart).toHaveBeenCalledTimes(1);
    expect(scanTagForEstablishment).toHaveBeenCalledWith(
      params.url,
      params.numeroId,
      true,
    );
  });

  it('does not duplicate an existing establishment and still starts the scan', async () => {
    const addEstablishment = jest.fn();
    useNfcStore.getState.mockReturnValue({
      establishments: [{...params, url: `${params.url}/`}],
      addEstablishment,
    });
    canNfcStart.mockResolvedValue(false);

    await activationNfc(params);

    expect(addEstablishment).not.toHaveBeenCalled();
    expect(scanTagForEstablishment).toHaveBeenCalledWith(
      params.url,
      params.numeroId,
      false,
    );
  });

  it('does not scan if the deeplink is missing required parameters', async () => {
    await activationNfc({url: params.url});

    expect(showToast).toHaveBeenCalledWith(
      'Paramètres d\'activation NFC manquant',
    );
    expect(useNfcStore.getState).not.toHaveBeenCalled();
    expect(canNfcStart).not.toHaveBeenCalled();
    expect(scanTagForEstablishment).not.toHaveBeenCalled();
  });
});
