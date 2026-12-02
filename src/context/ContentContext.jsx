import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_CMS_DATA } from '../data/defaultCmsData';
import { CMS_MODE, cmsClient } from '../lib/cms';

const ContentContext = createContext(null);

export const ContentProvider = ({ children }) => {
  const [works, setWorks] = useState(DEFAULT_CMS_DATA.works);
  const [partners, setPartners] = useState(DEFAULT_CMS_DATA.partners);
  const [sectionSettings, setSectionSettings] = useState(DEFAULT_CMS_DATA.section_settings);
  const [mode, setMode] = useState(CMS_MODE);
  const [isEmptyRemote, setIsEmptyRemote] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const state = await cmsClient.fetchState();
      setMode(state.mode);
      setIsEmptyRemote(Boolean(state.isEmptyRemote));
      setWorks(state.works);
      setPartners(state.partners);
      setSectionSettings(state.section_settings);
    } catch (err) {
      console.error('[ContentContext] Falling back to default seed data:', err);
      setError(err.message || 'Failed to load content');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const state = await cmsClient.fetchState();
        if (!active) return;
        setMode(state.mode);
        setIsEmptyRemote(Boolean(state.isEmptyRemote));
        setWorks(state.works);
        setPartners(state.partners);
        setSectionSettings(state.section_settings);
        setError(null);
      } catch (err) {
        if (!active) return;
        console.error('[ContentContext] Falling back to default seed data:', err);
        setError(err.message || 'Failed to load content');
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const createWork = useCallback(async (payload) => {
    const created = await cmsClient.createWork(payload);
    setWorks((prev) => [...prev, created].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)));
    setIsEmptyRemote(false);
    return created;
  }, []);

  const updateWork = useCallback(async (id, payload) => {
    const updated = await cmsClient.updateWork(id, payload);
    setWorks((prev) =>
      prev
        .map((w) => (String(w.id) === String(id) ? updated : w))
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    );
    return updated;
  }, []);

  const deleteWork = useCallback(async (id) => {
    await cmsClient.deleteWork(id);
    setWorks((prev) => prev.filter((w) => String(w.id) !== String(id)));
  }, []);

  const savePartners = useCallback(async (nextPartners) => {
    const saved = await cmsClient.savePartners(nextPartners);
    setPartners(saved);
    return saved;
  }, []);

  const saveSectionSettings = useCallback(async (key, data) => {
    const saved = await cmsClient.saveSectionSettings(key, data);
    setSectionSettings((prev) => ({
      ...prev,
      [key]: saved,
    }));
    return saved;
  }, []);

  const uploadImage = useCallback(async (file) => {
    return cmsClient.uploadImage(file);
  }, []);

  const importSnapshot = useCallback(async (snapshot) => {
    const nextState = await cmsClient.importSnapshot(snapshot);
    setWorks(nextState.works);
    setPartners(nextState.partners);
    setSectionSettings(nextState.section_settings);
    setIsEmptyRemote(Boolean(nextState.isEmptyRemote));
    return nextState;
  }, []);

  const getSectionWorks = useCallback(
    (sectionKey) => {
      return works
        .filter((w) => w.published !== false && Array.isArray(w.sections) && w.sections.includes(sectionKey))
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    },
    [works]
  );

  const publishedPartners = useMemo(
    () =>
      partners
        .filter((p) => p.published !== false)
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [partners]
  );

  const globalSettings = useMemo(
    () => ({
      ...DEFAULT_CMS_DATA.section_settings.global,
      ...(sectionSettings.global || {}),
    }),
    [sectionSettings]
  );

  const value = useMemo(
    () => ({
      mode,
      isLoading,
      isEmptyRemote,
      error,
      works,
      partners,
      publishedPartners,
      sectionSettings,
      globalSettings,
      getSectionWorks,
      refresh,
      createWork,
      updateWork,
      deleteWork,
      savePartners,
      saveSectionSettings,
      uploadImage,
      importSnapshot,
    }),
    [
      mode,
      isLoading,
      isEmptyRemote,
      error,
      works,
      partners,
      publishedPartners,
      sectionSettings,
      globalSettings,
      getSectionWorks,
      refresh,
      createWork,
      updateWork,
      deleteWork,
      savePartners,
      saveSectionSettings,
      uploadImage,
      importSnapshot,
    ]
  );

  return (
    <ContentContext.Provider value={value}>
      {children}
    </ContentContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useContent = () => {
  const ctx = useContext(ContentContext);
  if (!ctx) {
    throw new Error('useContent must be used within a ContentProvider');
  }
  return ctx;
};
