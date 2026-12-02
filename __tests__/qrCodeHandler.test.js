jest.mock('../src/utils/storage', () => ({
  storage: {getString: jest.fn(() => null)},
}));
jest.mock('../src/stores/useNfcStore', () => ({
  useNfcStore: {getState: jest.fn()},
}));
jest.mock('../src/stores/useTotpStore', () => ({
  useTotpStore: {getState: jest.fn()},
}));
jest.mock('../src/stores/useOtpServersStore', () => ({
  useOtpServersStore: {getState: jest.fn()},
}));
jest.mock('../src/stores/useManagersStore', () => ({
  useManagersStore: {getState: jest.fn()},
}));
jest.mock('../src/services/auth', () => ({
  showToast: jest.fn(),
  sync: jest.fn(),
  autoActivateTotp: jest.fn(),
}));
jest.mock('../src/utils/totp', () => ({
  __esModule: true,
  Totp: {parseTotpUrl: jest.fn(), buildEntry: jest.fn()},
}));
jest.mock('../src/utils/nfcUtils', () => ({
  canNfcStart: jest.fn(),
  checkNfc: jest.fn(),
}));
jest.mock('../src/services/nfcService', () => ({
  scanTagForEstablishment: jest.fn(),
}));
jest.mock('react-native-device-info', () => ({
  getManufacturer: jest.fn(),
  getModel: jest.fn(),
}));

import {showToast} from '../src/services/auth';
import {useNfcStore} from '../src/stores/useNfcStore';
import {useTotpStore} from '../src/stores/useTotpStore';
import {Totp} from '../src/utils/totp';
import {canNfcStart, checkNfc} from '../src/utils/nfcUtils';
import {scanTagForEstablishment} from '../src/services/nfcService';
import {handleUniversalQrCodeScan} from '../src/utils/qrCodeHandler';

describe('handleUniversalQrCodeScan', () => {
  const nfcData = {
    url: 'https://manager.example',
    numeroId: 'device-42',
    etablissement: 'Université Test',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
    checkNfc.mockResolvedValue({isSupported: true, isEnabled: true});
    canNfcStart.mockResolvedValue(true);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('adds a new NFC establishment and starts scanning its tag', async () => {
    const addEstablishment = jest.fn();
    useNfcStore.getState.mockReturnValue({
      establishments: [],
      addEstablishment,
    });

    await expect(
      handleUniversalQrCodeScan(JSON.stringify(nfcData)),
    ).resolves.toEqual({success: true, establishment: nfcData});

    expect(addEstablishment).toHaveBeenCalledWith(nfcData);
    expect(showToast).toHaveBeenCalledWith('Établissement NFC ajouté');
    expect(canNfcStart).toHaveBeenCalledTimes(1);
    expect(scanTagForEstablishment).toHaveBeenCalledWith(
      nfcData.url,
      nfcData.numeroId,
      true,
    );
  });

  it('rejects a duplicate NFC establishment from QR and does not start scanning', async () => {
    const addEstablishment = jest.fn();
    useNfcStore.getState.mockReturnValue({
      establishments: [nfcData],
      addEstablishment,
    });

    await expect(
      handleUniversalQrCodeScan(JSON.stringify(nfcData)),
    ).resolves.toEqual({
      success: false,
      message: 'Cet établissement est déjà ajouté.',
    });

    expect(addEstablishment).not.toHaveBeenCalled();
    expect(canNfcStart).not.toHaveBeenCalled();
    expect(scanTagForEstablishment).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
  });

  it('does not add or scan an NFC establishment on a device without NFC support', async () => {
    checkNfc.mockResolvedValue({isSupported: false, isEnabled: false});

    await expect(
      handleUniversalQrCodeScan(JSON.stringify(nfcData)),
    ).resolves.toEqual({
      success: false,
      message: 'NFC non supporté sur cet appareil',
    });

    expect(useNfcStore.getState).not.toHaveBeenCalled();
    expect(canNfcStart).not.toHaveBeenCalled();
    expect(scanTagForEstablishment).not.toHaveBeenCalled();
    expect(showToast).toHaveBeenCalledWith(
      'NFC non supporté sur cet appareil',
    );
  });

  it('rejects missing QR content without accessing stores', async () => {
    await expect(handleUniversalQrCodeScan({})).resolves.toEqual({
      success: false,
      message: 'QR code invalide',
    });

    expect(showToast).toHaveBeenCalledWith('QR code invalide');
    expect(useNfcStore.getState).not.toHaveBeenCalled();
    expect(useTotpStore.getState).not.toHaveBeenCalled();
  });

  it('routes TOTP QR codes to the TOTP store', async () => {
    const parsedTotp = {
      secret: 'JBSWY3DPEHPK3PXP',
      name: 'Paris 1: peniel@example.fr',
    };
    const entry = {name: parsedTotp.name, algorithm: 'SHA1'};
    const setTotpObjects = jest.fn();
    Totp.parseTotpUrl.mockReturnValue(parsedTotp);
    Totp.buildEntry.mockReturnValue(entry);
    useTotpStore.getState
      .mockReturnValueOnce({setTotpObjects})
      .mockReturnValueOnce({totpObjects: {existing: {name: 'Existing'}}});

    await expect(
      handleUniversalQrCodeScan('otpauth://totp/Paris%201:user?secret=abc'),
    ).resolves.toEqual({
      success: true,
      totpKey: parsedTotp.secret,
      serverName: parsedTotp.name,
    });

    expect(Totp.parseTotpUrl).toHaveBeenCalledWith(
      'otpauth://totp/Paris%201:user?secret=abc',
    );
    expect(setTotpObjects).toHaveBeenCalledWith({
      existing: {name: 'Existing'},
      [parsedTotp.secret]: entry,
    });
    expect(showToast).toHaveBeenCalledWith('TOTP ajouté avec succès');
    expect(checkNfc).not.toHaveBeenCalled();
  });

  it('reports unrecognized QR content', async () => {
    await expect(
      handleUniversalQrCodeScan('https://example.test/unrecognized'),
    ).resolves.toEqual({
      success: false,
      message: 'Type de QR code non reconnu',
    });

    expect(showToast).toHaveBeenCalledWith('Type de QR code non reconnu');
    expect(useNfcStore.getState).not.toHaveBeenCalled();
    expect(useTotpStore.getState).not.toHaveBeenCalled();
  });
});
