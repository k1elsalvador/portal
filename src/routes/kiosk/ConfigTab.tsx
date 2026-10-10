import { useState } from 'react'
import { useCommandQueue } from '../../app/commandQueue'
import { sendCommand } from '../../lib/commands'
import { ALLOWED_CURRENCY_CODES, currencySymbol, isAllowedCurrencyCode } from '../../lib/currencies'
import type { DeviceConfigDto, LanguageCode, PulseDto } from '../../lib/protocol'
import { NotSupportedNotice, TabLoad, type KioskCtx } from './shared'
import { useKioskLoad } from './useKioskLoad'
import { useT } from '../../lib/i18n/LocaleContext'
import kioskConfigDict from '../../lib/i18n/dict/kioskConfig'

/** Language display names are the language's own name, not translated by UI locale. */
const LANGUAGES: { code: LanguageCode; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'de', label: 'Deutsch' },
  { code: 'es', label: 'Español' },
  { code: 'it', label: 'Italiano' },
  { code: 'jp', label: '日本語' },
]

const MAX_COIN_PULSES = 6
const MAX_BILL_PULSES = 10

type SaveState =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'queued' }
  | { kind: 'saved' }
  | { kind: 'no-response' }
  | { kind: 'error'; message: string }

export function ConfigTab({ ctx }: { ctx: KioskCtx }) {
  const t = useT(kioskConfigDict)
  if (!ctx.supports('config.get')) return <NotSupportedNotice feature={t.notSupportedFeature} />
  return <ConfigTabInner ctx={ctx} />
}

function ConfigTabInner({ ctx }: { ctx: KioskCtx }) {
  const t = useT(kioskConfigDict)
  const { state, reload, setData } = useKioskLoad(() =>
    sendCommand('config.get', undefined, { signer: ctx.signer, kioskPubkeyHex: ctx.pubkeyHex, relays: ctx.relays }),
  )

  return (
    <>
      <h2 className="section-title" style={{ marginBottom: 6 }}>
        {t.sectionTitle}
      </h2>
      <p className="muted" style={{ margin: '0 0 18px', fontSize: 12.5, lineHeight: 1.55, maxWidth: 640 }}>
        {t.intro.prefix} <strong>{t.intro.save}</strong>. {t.intro.middle} <strong>{t.intro.queued}</strong>{' '}
        {t.intro.suffix}
      </p>
      <TabLoad state={state} reload={reload}>
        {(config) => <ConfigForm key={ctx.pubkeyHex} ctx={ctx} initial={config} onSaved={setData} />}
      </TabLoad>
      {ctx.supports('volume.get') && <VolumeCard ctx={ctx} />}
    </>
  )
}

function ConfigForm({
  ctx,
  initial,
  onSaved,
}: {
  ctx: KioskCtx
  initial: DeviceConfigDto
  onSaved: (config: DeviceConfigDto) => void
}) {
  const t = useT(kioskConfigDict)
  const { trackDeferred } = useCommandQueue()
  // Normalize arrays a kiosk serializer might have omitted -- the form (and the DTO we
  // send back on Save) must always carry real arrays.
  const [form, setForm] = useState<DeviceConfigDto>({
    ...initial,
    Pulses: initial.Pulses ?? [],
    BillPulses: initial.BillPulses ?? [],
    Languages: initial.Languages ?? [],
  })
  const [save, setSave] = useState<SaveState>({ kind: 'idle' })

  const set = <K extends keyof DeviceConfigDto>(key: K, value: DeviceConfigDto[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const toggleLanguage = (code: LanguageCode) => {
    setForm((prev) => {
      const has = prev.Languages.includes(code)
      if (has && prev.Languages.length === 1) return prev // at least one must stay active
      return {
        ...prev,
        Languages: has ? prev.Languages.filter((l) => l !== code) : [...prev.Languages, code],
      }
    })
  }

  const setPulses = (key: 'Pulses' | 'BillPulses', pulses: PulseDto[]) => set(key, pulses)

  async function submit() {
    setSave({ kind: 'saving' })
    let queueHandle: ReturnType<typeof trackDeferred> | undefined
    const result = await sendCommand(
      'config.save',
      form,
      { signer: ctx.signer, kioskPubkeyHex: ctx.pubkeyHex, relays: ctx.relays },
      {
        onDeferred: () => {
          queueHandle = trackDeferred(t.save.saveConfiguration)
          setSave({ kind: 'queued' })
        },
      },
    )
    if (result.kind === 'ok') {
      queueHandle?.succeeded()
      setSave({ kind: 'saved' })
      // The kiosk echoes the applied config (incl. server-preserved fields) -- adopt it.
      setForm(result.result)
      onSaved(result.result)
    } else if (result.kind === 'timeout') {
      setSave({ kind: 'no-response' })
    } else {
      queueHandle?.failed(result.error)
      setSave({ kind: 'error', message: result.error })
    }
  }

  return (
    <>
      <div className="card">
        <h3 className="card-heading" style={{ marginBottom: 16 }}>
          {t.device.heading}
        </h3>
        <div className="form-row">
          <label>{t.device.serialCode}</label>
          <input className="input" value={form.SerialCode} disabled style={{ width: 200 }} />
        </div>
        <div className="form-row">
          <label>{t.device.hardwareModel}</label>
          <input className="input" value={form.Model} disabled style={{ width: 200 }} />
        </div>
        <div className="form-row">
          <label htmlFor="cfg-name">{t.device.name}</label>
          <input
            id="cfg-name"
            className="input"
            value={form.Name}
            onChange={(e) => set('Name', e.target.value)}
            style={{ width: 260 }}
          />
        </div>
        <div className="form-row">
          <label htmlFor="cfg-currency">{t.device.currency}</label>
          <select
            id="cfg-currency"
            className="input"
            value={form.Currency}
            onChange={(e) => {
              // Picking a code also refreshes the symbol; the symbol stays editable after.
              const code = e.target.value
              setForm((prev) => ({ ...prev, Currency: code, CurrencySymbol: currencySymbol(code) }))
            }}
            style={{ width: 110 }}
          >
            {/* A kiosk may already hold a value outside the allowed list; keep it selectable so
                the form can render it, but new input is restricted to that list. */}
            {!isAllowedCurrencyCode(form.Currency) && (
              <option value={form.Currency}>
                {form.Currency === '' ? '—' : t.device.currencyNotAllowed(form.Currency)}
              </option>
            )}
            {ALLOWED_CURRENCY_CODES.map((code) => (
              <option key={code} value={code}>{code}</option>
            ))}
          </select>
          <input
            className="input"
            aria-label={t.device.currencySymbolAriaLabel}
            value={form.CurrencySymbol}
            maxLength={3}
            onChange={(e) => set('CurrencySymbol', e.target.value)}
            style={{ width: 60 }}
          />
          <span className="faint" style={{ fontSize: 11.5 }}>{t.device.codeSymbolNote}</span>
        </div>
        <div className="form-row">
          <label htmlFor="cfg-max">{t.device.maximumDeposit}</label>
          <input
            id="cfg-max"
            className="input"
            type="number"
            min={0}
            value={form.MaximumAmount}
            onChange={(e) => set('MaximumAmount', Number(e.target.value))}
            style={{ width: 110 }}
          />
        </div>
        <div className="form-row" style={{ marginBottom: 0 }}>
          <label htmlFor="cfg-commission">{t.device.commission}</label>
          <input
            id="cfg-commission"
            className="input"
            type="number"
            min={0}
            step={0.1}
            value={form.Commission}
            onChange={(e) => set('Commission', Number(e.target.value))}
            style={{ width: 110 }}
          />
        </div>
      </div>

      <div className="card">
        <h3 className="card-heading" style={{ marginBottom: 16 }}>
          {t.display.heading}
        </h3>
        <div className="form-row" style={{ marginBottom: 0 }}>
          <label htmlFor="cfg-brightness">{t.display.brightness}</label>
          <input
            id="cfg-brightness"
            type="range"
            min={0}
            max={100}
            value={form.Brightness}
            onChange={(e) => set('Brightness', Number(e.target.value))}
            style={{ width: 220 }}
          />
          <span className="mono" style={{ fontSize: 13 }}>{form.Brightness}</span>
        </div>
        <p className="faint" style={{ margin: '10px 0 0', maxWidth: 560 }}>
          {t.display.note}
        </p>
      </div>

      <div className="card">
        <h3 className="card-heading" style={{ marginBottom: 16 }}>
          {t.languages.heading}
        </h3>
        <div className="row" style={{ flexWrap: 'wrap', gap: 10 }}>
          {LANGUAGES.map((lang) => {
            const checked = form.Languages.includes(lang.code)
            return (
              <label key={lang.code} className={`check-chip${checked ? ' checked' : ''}`}>
                <input type="checkbox" checked={checked} onChange={() => toggleLanguage(lang.code)} />
                {lang.label}
              </label>
            )
          })}
        </div>
        <p className="faint" style={{ margin: '10px 0 0' }}>{t.languages.note}</p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 14,
          marginBottom: 0,
        }}
      >
        <PulseTable
          title={t.pulses.coinTitle}
          max={MAX_COIN_PULSES}
          pulses={form.Pulses}
          symbol={form.CurrencySymbol}
          onChange={(p) => setPulses('Pulses', p)}
          t={t}
        />
        <PulseTable
          title={t.pulses.billTitle}
          max={MAX_BILL_PULSES}
          pulses={form.BillPulses}
          symbol={form.CurrencySymbol}
          onChange={(p) => setPulses('BillPulses', p)}
          t={t}
        />
      </div>

      <div className="row" style={{ gap: 14, flexWrap: 'wrap', margin: '14px 0 22px' }}>
        <button
          type="button"
          className="btn-primary"
          style={{ padding: '12px 26px', fontSize: 13.5 }}
          disabled={save.kind === 'saving'}
          onClick={() => void submit()}
        >
          {save.kind === 'saving' ? t.save.saving : t.save.saveConfiguration}
        </button>
        {save.kind === 'queued' && <span className="notice-queued">{t.save.queued}</span>}
        {save.kind === 'saved' && <span className="ok-text">{t.save.saved}</span>}
        {save.kind === 'no-response' && (
          <span className="muted" style={{ maxWidth: 460 }}>
            {t.save.noResponse}
          </span>
        )}
        {save.kind === 'error' && <span className="error-text">{t.save.error(save.message)}</span>}
      </div>
    </>
  )
}

type ConfigDict = ReturnType<typeof useT<typeof kioskConfigDict.en>>

function PulseTable({
  title,
  max,
  pulses,
  symbol,
  onChange,
  t,
}: {
  title: string
  max: number
  pulses: PulseDto[]
  symbol: string
  onChange: (pulses: PulseDto[]) => void
  t: ConfigDict
}) {
  const setValue = (index: number, value: number) => {
    onChange(pulses.map((p, i) => (i === index ? { ...p, Value: value } : p)))
  }
  const remove = (index: number) => {
    // Pulse numbers stay positional (1..n), matching the local page's model.
    onChange(pulses.filter((_, i) => i !== index).map((p, i) => ({ ...p, Pulse: i + 1 })))
  }
  const add = () => {
    if (pulses.length >= max) return
    onChange([...pulses, { Pulse: pulses.length + 1, Value: 0 }])
  }

  return (
    <div className="card" style={{ marginBottom: 0 }}>
      <h3 className="card-heading">
        {title} <span className="card-heading-note">{t.pulses.ofMax(pulses.length, max)}</span>
      </h3>
      {pulses.map((pulse, index) => (
        <div key={index} className="row" style={{ gap: 10, marginBottom: 9, fontSize: 13 }}>
          <span style={{ width: 64, color: 'var(--muted)' }}>{t.pulses.pulseLabel(pulse.Pulse)}</span>
          <input
            className="input mono"
            type="number"
            min={0}
            step={0.01}
            value={pulse.Value}
            onChange={(e) => setValue(index, Number(e.target.value))}
            style={{ width: 90, padding: '7px 9px' }}
            aria-label={t.pulses.valueAriaLabel(title, pulse.Pulse)}
          />
          <span className="faint">{symbol}</span>
          <span style={{ flex: 1 }} />
          <button type="button" className="btn-link-danger" onClick={() => remove(index)}>
            {t.pulses.remove}
          </button>
        </div>
      ))}
      <button type="button" className="btn" style={{ marginTop: 4, padding: '8px 14px', fontSize: 12 }} disabled={pulses.length >= max} onClick={add}>
        {t.pulses.addPrefix} {title.toLowerCase().replace(/s$/, '')}
      </button>
    </div>
  )
}

/** Volume is deliberately separate from the batched Save -- it applies immediately. */
function VolumeCard({ ctx }: { ctx: KioskCtx }) {
  const t = useT(kioskConfigDict)
  const { state, reload } = useKioskLoad(() =>
    sendCommand('volume.get', undefined, { signer: ctx.signer, kioskPubkeyHex: ctx.pubkeyHex, relays: ctx.relays }),
  )
  const [percent, setPercent] = useState<number>()
  const [applying, setApplying] = useState(false)
  const [testing, setTesting] = useState(false)
  const [message, setMessage] = useState<{ tone: 'ok' | 'muted' | 'error'; text: string }>()

  const loaded = state.kind === 'ok' ? state.data.percent : undefined
  const value = percent ?? loaded ?? 50

  async function apply() {
    setApplying(true)
    setMessage(undefined)
    const result = await sendCommand(
      'volume.set',
      { percent: value },
      { signer: ctx.signer, kioskPubkeyHex: ctx.pubkeyHex, relays: ctx.relays },
    )
    setApplying(false)
    if (result.kind === 'ok') setMessage({ tone: 'ok', text: t.volume.appliedMessage })
    else if (result.kind === 'timeout') setMessage({ tone: 'muted', text: t.volume.noAnswerMessage })
    else setMessage({ tone: 'error', text: t.volume.rejectedMessage(result.error) })
  }

  async function test() {
    setTesting(true)
    setMessage(undefined)
    const result = await sendCommand('volume.test', undefined, {
      signer: ctx.signer,
      kioskPubkeyHex: ctx.pubkeyHex,
      relays: ctx.relays,
    })
    setTesting(false)
    if (result.kind === 'ok') setMessage({ tone: 'ok', text: t.volume.playedMessage })
    else if (result.kind === 'timeout') setMessage({ tone: 'muted', text: t.volume.noAnswerMessage })
    else setMessage({ tone: 'error', text: t.volume.rejectedMessage(result.error) })
  }

  return (
    <div className="card">
      <h3 className="card-heading" style={{ marginBottom: 6 }}>
        {t.volume.heading}
      </h3>
      <p className="card-subtext" style={{ margin: '0 0 14px', maxWidth: 560 }}>
        {t.volume.subtext}
      </p>
      {state.kind === 'loading' && <p className="muted" style={{ margin: 0 }}>{t.volume.reading}</p>}
      {state.kind === 'no-response' && (
        <p className="muted" style={{ margin: '0 0 12px' }}>
          {t.volume.noResponsePrefix}{' '}
          <button type="button" className="btn" style={{ padding: '5px 12px', fontSize: 11.5 }} onClick={reload}>
            {t.volume.askAgain}
          </button>
        </p>
      )}
      {(state.kind === 'ok' || state.kind === 'error') && (
        <>
          <div className="form-row" style={{ marginBottom: 12 }}>
            <label htmlFor="volume-slider">{t.volume.systemVolume}</label>
            <input
              id="volume-slider"
              type="range"
              min={0}
              max={100}
              value={value}
              onChange={(e) => setPercent(Number(e.target.value))}
              style={{ width: 220 }}
            />
            <span className="mono" style={{ fontSize: 13 }}>{value}</span>
            <button type="button" className="btn" disabled={applying} onClick={() => void apply()}>
              {applying ? t.volume.applying : t.volume.apply}
            </button>
          </div>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn" disabled={testing} onClick={() => void test()}>
              {testing ? t.volume.playing : t.volume.testVolume}
            </button>
            <span className="faint">{t.volume.testNote}</span>
          </div>
        </>
      )}
      {message && (
        <p className={message.tone === 'ok' ? 'ok-text' : message.tone === 'error' ? 'error-text' : 'muted'} style={{ margin: '10px 0 0' }}>
          {message.text}
        </p>
      )}
    </div>
  )
}
