import { useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import ControlsPanel from './components/ControlsPanel';
import ExportTools from './components/ExportTools';
import PatternCanvas from './components/PatternCanvas';
import { DEFAULT_SETTINGS, calculatePattern } from './utils/geometry';
import { createLayout } from './utils/layoutEngine';
import './App.css';

const PRESET_KEY = 'fold-over-bag-pattern-preset';

export default function App() {
  const [settings, setSettings] = useState(() => {
    const savedSettings = localStorage.getItem(PRESET_KEY);
    return savedSettings ? { ...DEFAULT_SETTINGS, ...JSON.parse(savedSettings) } : DEFAULT_SETTINGS;
  });
  const [presetSaved, setPresetSaved] = useState(() => Boolean(localStorage.getItem(PRESET_KEY)));

  const pattern = useMemo(() => calculatePattern(settings), [settings]);
  const layout = useMemo(() => createLayout(pattern, settings), [pattern, settings]);

  function savePreset() {
    localStorage.setItem(PRESET_KEY, JSON.stringify(settings));
    setPresetSaved(true);
  }

  function loadPreset() {
    const savedSettings = localStorage.getItem(PRESET_KEY);
    if (savedSettings) {
      setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(savedSettings) });
    }
  }

  function printPattern() {
    if (layout.mode === 'a4') {
      window.print();
      return;
    }

    flushSync(() => setSettings({ ...settings, layoutMode: 'a4' }));
    window.print();
  }

  return (
    <div className={`app-shell ${settings.darkMode ? 'dark' : ''}`}>
      <ControlsPanel settings={settings} onChange={setSettings} onSavePreset={savePreset} onLoadPreset={loadPreset} hasPreset={presetSaved} />
      <div className="workspace-column">
        <PatternCanvas layout={layout} pattern={pattern} settings={settings} />
        <ExportTools layout={layout} pattern={pattern} settings={settings} onPrint={printPattern} />
      </div>
    </div>
  );
}
