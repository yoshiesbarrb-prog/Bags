import { displayFromMm, formatUnit, inputToMm } from '../utils/geometry';

function NumberField({ id, label, value, unit, min, max, step, onChange }) {
  return (
    <label className="field" htmlFor={id}>
      <span>{label}</span>
      <div className="inline-input">
        <input id={id} type="number" min={min} max={max} step={step} value={displayFromMm(value, unit)} onChange={(event) => onChange(inputToMm(event.target.value, unit))} />
        <small>{unit}</small>
      </div>
    </label>
  );
}

export default function ControlsPanel({ settings, onChange, onSavePreset, onLoadPreset, hasPreset }) {
  const unitStep = settings.unit === 'in' ? 0.05 : 1;
  const dimensionBounds = settings.unit === 'in' ? { min: 1, max: 30 } : { min: 25, max: 760 };
  const thicknessBounds = settings.unit === 'in' ? { min: 0.1, max: 10 } : { min: 1, max: 250 };
  const seamBounds = settings.unit === 'in' ? { min: 0.1, max: 2 } : { min: 3, max: 40 };

  function update(key, value) {
    onChange({ ...settings, [key]: value });
  }

  return (
    <aside className="controls-panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Local pattern lab</p>
          <h1>Fold-over bag generator</h1>
        </div>
        <button className="icon-toggle" type="button" aria-label="Toggle dark mode" onClick={() => update('darkMode', !settings.darkMode)}>
          {settings.darkMode ? 'Light' : 'Dark'}
        </button>
      </div>

      <section className="control-section">
        <div className="section-title">Measure</div>
        <div className="segmented-control" role="group" aria-label="Units">
          <button type="button" className={settings.unit === 'mm' ? 'active' : ''} onClick={() => update('unit', 'mm')}>mm</button>
          <button type="button" className={settings.unit === 'in' ? 'active' : ''} onClick={() => update('unit', 'in')}>in</button>
        </div>
        <NumberField id="book-width" label="Book width" value={settings.bookWidth} unit={settings.unit} min={dimensionBounds.min} max={dimensionBounds.max} step={unitStep} onChange={(value) => update('bookWidth', value)} />
        <NumberField id="book-height" label="Book height" value={settings.bookHeight} unit={settings.unit} min={dimensionBounds.min} max={dimensionBounds.max} step={unitStep} onChange={(value) => update('bookHeight', value)} />
        <NumberField id="book-thickness" label="Book thickness" value={settings.bookThickness} unit={settings.unit} min={thicknessBounds.min} max={thicknessBounds.max} step={unitStep} onChange={(value) => update('bookThickness', value)} />
        <NumberField id="seam" label="Seam allowance" value={settings.seamAllowance} unit={settings.unit} min={seamBounds.min} max={seamBounds.max} step={unitStep} onChange={(value) => update('seamAllowance', value)} />
      </section>

      <section className="control-section">
        <div className="section-title">Shape</div>
        <label className="field" htmlFor="flap-percent">
          <span>Flap length</span>
          <div className="range-row">
            <input id="flap-percent" type="range" min="20" max="70" value={settings.flapPercent} onChange={(event) => update('flapPercent', Number(event.target.value))} />
            <strong>{settings.flapPercent}%</strong>
          </div>
        </label>
        <label className="field" htmlFor="flap-style">
          <span>Flap design</span>
          <select id="flap-style" value={settings.flapStyle} onChange={(event) => update('flapStyle', event.target.value)}>
            <option value="straight">Straight rectangle</option>
            <option value="angled">Angled in</option>
            <option value="rounded">Rounded corners</option>
            <option value="curved">Full curve</option>
          </select>
        </label>
        {settings.flapStyle !== 'straight' && settings.flapStyle !== 'curved' && (
          <label className="field" htmlFor="flap-shape-depth">
            <span>{settings.flapStyle === 'rounded' ? 'Corner radius' : 'Angle depth'}</span>
            <div className="range-row">
              <input id="flap-shape-depth" type="range" min="0" max="60" value={settings.flapShapeDepth} onChange={(event) => update('flapShapeDepth', Number(event.target.value))} />
              <strong>{formatUnit(settings.flapShapeDepth, settings.unit)}</strong>
            </div>
          </label>
        )}
        {settings.flapStyle === 'angled' && (
          <label className="field" htmlFor="angled-corner-radius">
            <span>Angled edge curve</span>
            <div className="range-row">
              <input id="angled-corner-radius" type="range" min="0" max="40" value={settings.angledCornerRadius ?? 0} onChange={(event) => update('angledCornerRadius', Number(event.target.value))} />
              <strong>{formatUnit(settings.angledCornerRadius ?? 0, settings.unit)}</strong>
            </div>
          </label>
        )}
        <label className="field" htmlFor="gusset-multiplier">
          <span>Gusset depth multiplier</span>
          <div className="range-row">
            <input id="gusset-multiplier" type="range" min="0.5" max="2.5" step="0.05" value={settings.gussetMultiplier} onChange={(event) => update('gussetMultiplier', Number(event.target.value))} />
            <strong>{settings.gussetMultiplier.toFixed(2)}x</strong>
          </div>
        </label>
        <label className="switch-row">
          <input type="checkbox" checked={settings.zipperEnabled} onChange={(event) => update('zipperEnabled', event.target.checked)} />
          <span>Top zipper under flap</span>
        </label>
        <label className="switch-row">
          <input type="checkbox" checked={settings.showStitchLines} onChange={(event) => update('showStitchLines', event.target.checked)} />
          <span>Show stitch lines</span>
        </label>
        <label className="switch-row">
          <input type="checkbox" checked={settings.showAlignmentMarks} onChange={(event) => update('showAlignmentMarks', event.target.checked)} />
          <span>Show alignment notches</span>
        </label>
        <label className="field" htmlFor="closure-type">
          <span>Closure marks</span>
          <select id="closure-type" value={settings.closureType} onChange={(event) => update('closureType', event.target.value)}>
            <option value="none">None</option>
            <option value="magnetic">Magnetic snap</option>
            <option value="button">Button</option>
            <option value="velcro">Velcro patch</option>
          </select>
        </label>
      </section>

      <section className="control-section">
        <div className="section-title">Layout</div>
        <label className="field" htmlFor="pattern-type">
          <span>Pattern type</span>
          <select id="pattern-type" value={settings.patternType} onChange={(event) => update('patternType', event.target.value)}>
            <option value="simple">Simple bag</option>
            <option value="crossbody">Crossbody extension</option>
          </select>
        </label>
        <label className="field" htmlFor="layout-mode">
          <span>Preview mode</span>
          <select id="layout-mode" value={settings.layoutMode} onChange={(event) => update('layoutMode', event.target.value)}>
            <option value="workspace">Pattern workspace</option>
            <option value="a4">Print-ready pages</option>
          </select>
        </label>
        {settings.layoutMode === 'a4' && (
          <label className="field" htmlFor="paper-size">
            <span>Paper size</span>
            <select id="paper-size" value={settings.paperSize} onChange={(event) => update('paperSize', event.target.value)}>
              <option value="a4">A4 portrait</option>
              <option value="a3">A3 portrait</option>
            </select>
          </label>
        )}
        <label className="field" htmlFor="print-scale">
          <span>Print scale</span>
          <select id="print-scale" value={settings.printScale} onChange={(event) => update('printScale', event.target.value)}>
            <option value="100">100%</option>
            <option value="fit">Fit to page</option>
            <option value="custom">Custom</option>
          </select>
        </label>
        {settings.printScale === 'custom' && (
          <label className="field" htmlFor="custom-scale">
            <span>Custom scale</span>
            <div className="inline-input">
              <input id="custom-scale" type="number" min="25" max="200" value={settings.customScale} onChange={(event) => update('customScale', Number(event.target.value))} />
              <small>%</small>
            </div>
          </label>
        )}
      </section>

      <section className="control-section preset-row">
        <button type="button" onClick={onSavePreset}>Save preset</button>
        <button type="button" disabled={!hasPreset} onClick={onLoadPreset}>Load preset</button>
      </section>
    </aside>
  );
}