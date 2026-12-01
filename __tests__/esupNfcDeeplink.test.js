import {
  handleEsupNfcDeeplink,
  parseEsupNfcDeeplink,
} from '../src/utils/esupNfcDeeplink';

const href =
  'esupauth://app/auth/esupnfc?numeroId=device-42&amp;url=https%3A%2F%2Fmanager.example%2F&amp;etablissement=Universit%C3%A9+Test';

describe('Esup NFC deeplink handling', () => {
  it('parses the NFC parameters, including HTML-escaped separators', () => {
    expect(parseEsupNfcDeeplink(href)).toEqual({
      numeroId: 'device-42',
      url: 'https://manager.example/',
      etablissement: 'Université Test',
    });
  });

  it.each([
    'https://manager.example/not-a-deeplink',
    'esupauth://app/auth/esupnfc',
    'esupauth://app/auth/esupnfc?numeroId=device-42&url=https%3A%2F%2Fmanager.example',
  ])('ignores malformed or incomplete deeplinks', url => {
    expect(parseEsupNfcDeeplink(url)).toBeNull();
  });

  it('activates a deeplink only once, including while activation is pending', async () => {
    let finishActivation;
    const activate = jest.fn(
      () =>
        new Promise(resolve => {
          finishActivation = resolve;
        }),
    );
    const inProgressRef = {current: false};
    const lastDeeplinkRef = {current: null};

    const firstActivation = handleEsupNfcDeeplink({
      href,
      inProgressRef,
      lastDeeplinkRef,
      activate,
    });
    const duplicateWhilePending = await handleEsupNfcDeeplink({
      href,
      inProgressRef,
      lastDeeplinkRef,
      activate,
    });

    expect(duplicateWhilePending).toBe(true);
    expect(activate).toHaveBeenCalledTimes(1);

    finishActivation();
    await firstActivation;

    await handleEsupNfcDeeplink({
      href,
      inProgressRef,
      lastDeeplinkRef,
      activate,
    });

    expect(activate).toHaveBeenCalledTimes(1);
  });

  it('allows retrying a deeplink after activation fails', async () => {
    const activate = jest
      .fn()
      .mockRejectedValueOnce(new Error('Scan failed'))
      .mockResolvedValueOnce();
    const refs = {
      inProgressRef: {current: false},
      lastDeeplinkRef: {current: null},
    };

    await expect(
      handleEsupNfcDeeplink({href, ...refs, activate}),
    ).rejects.toThrow('Scan failed');

    await expect(
      handleEsupNfcDeeplink({href, ...refs, activate}),
    ).resolves.toBe(true);
    expect(activate).toHaveBeenCalledTimes(2);
  });
});
