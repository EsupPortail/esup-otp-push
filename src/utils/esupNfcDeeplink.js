export const parseEsupNfcDeeplink = href => {
  const normalizedHref = href?.replace(/&amp;/g, '&');

  if (!normalizedHref?.startsWith('esupauth://app/auth/esupnfc')) {
    return null;
  }

  const query = normalizedHref.split('?')[1];
  if (!query) return null;

  const params = new URLSearchParams(query);
  const numeroId = params.get('numeroId');
  const url = params.get('url');
  const etablissement = params.get('etablissement');

  if (!numeroId || !url || !etablissement) {
    return null;
  }

  return {numeroId, url, etablissement};
};

export const handleEsupNfcDeeplink = async ({
  href,
  inProgressRef,
  lastDeeplinkRef,
  activate,
}) => {
  const nfcInfos = parseEsupNfcDeeplink(href);
  if (!nfcInfos) return false;

  const deeplinkKey = `${nfcInfos.url}|${nfcInfos.numeroId}`;
  if (inProgressRef.current || lastDeeplinkRef.current === deeplinkKey) {
    return true;
  }

  inProgressRef.current = true;
  lastDeeplinkRef.current = deeplinkKey;

  try {
    await activate(nfcInfos);
  } catch (error) {
    lastDeeplinkRef.current = null;
    throw error;
  } finally {
    inProgressRef.current = false;
  }

  return true;
};
