import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft,
  Check,
  ChevronDown,
  CircleAlert,
  Clapperboard,
  Clock3,
  Copy,
  Dices,
  Download,
  ExternalLink,
  History,
  Moon,
  Plus,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  X,
  AudioLines,
  Zap,
  Scissors,
  RefreshCw,
  Pencil,
  MessageCircleHeart,
  Square,
} from 'lucide-react'
import { actions, choices, maxIdea, maxScript } from '../shared'
import { AdSpaces, Privacy } from './ads'
import { vote } from './gemini.js'
import { Engine } from './Engine.jsx'
import './style.css'

const filters = [
  ['format', 'Formato', Clapperboard],
  ['duration', 'Duración', Clock3],
  ['tone', 'Tono', AudioLines],
]
const icons = { engagement: MessageCircleHeart, hook: Zap, shorter: Scissors, redo: RefreshCw }
const suggestions = [
  'Tres trucos para sacar fotos increíbles con el celular al atardecer',
  'Cómo preparar un café de especialidad en casa sin máquinas caras',
  'Un día en Buenos Aires con poco presupuesto',
  'Por qué los gatos se meten en cajas tan pequeñas',
  'Cómo empezar a entrenar en casa sin comprar equipamiento',
  'El día que me animé a viajar solo por primera vez',
  'Una receta de pasta con solo tres ingredientes',
  'Cómo dejar de procrastinar cuando tienes mil cosas por hacer',
]
const empty = { idea: '', format: '', duration: '', tone: '' }
function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}
function write(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
function Hero() {
  return (
    <div className="hero">
      <div className="art" aria-hidden="true">
        <img src="/claqueta.webp" alt="" draggable="false" />
        <svg className="strokes" viewBox="0 0 36 33" fill="currentColor">
          <path d="M29 19Q19 -1 24 0Q27 0 30 18Q30 20 29 19M22 24Q1 13 6 10Q9 8 23 23Q24 25 22 24M20 31Q-1 27 0 31Q1 34 20 32Z" />
        </svg>
        <svg className="twinkle" viewBox="0 0 42 42" fill="currentColor">
          <path d="M15 9C17 19 18 22 28 24Q30 24.5 28 25C18 27 17 30 15 40Q14.5 42 14 40C12 30 11 27 1 25Q-1 24.5 1 24C11 22 12 19 14 9Q14.5 7 15 9M33 1Q34 8 40 9Q42 9.5 40 10Q34 11 33 18Q32.5 19 32 18Q31 11 25 10Q23 9.5 25 9Q31 8 32 1Q32.5 0 33 1" />
        </svg>
      </div>
      <h1>
        De idea a <em>guion.</em>
      </h1>
      <p>Convierte tus ideas en guiones profesionales con IA.</p>
    </div>
  )
}
function Picker({ field, label, Icon, value, set, open, toggle }) {
  const ref = useRef()
  useEffect(() => {
    if (!open) return
    const dismiss = (e) => {
      if (!ref.current.contains(e.target)) toggle(false)
    }
    const key = (e) => {
      if (e.key === 'Escape') {
        toggle(false)
        ref.current.firstChild.focus()
      }
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', key)
    }
  }, [open, toggle])
  return (
    <div
      className="picker"
      ref={ref}
      onBlur={(e) => {
        if (open && !ref.current.contains(e.relatedTarget)) toggle(false)
      }}
    >
      <button
        type="button"
        className={'filter' + (value ? ' selected' : '')}
        aria-expanded={open}
        aria-label={label + (value ? ', ' + value : '')}
        onClick={() => toggle(!open)}
      >
        <Icon size={17} />
        <span>{value || label}</span>
        <ChevronDown size={14} />
      </button>
      {open && (
        <div className="options" role="group" aria-label={label}>
          {['', ...choices[field]].map((v) => (
            <button
              type="button"
              key={v}
              onClick={() => {
                set(v)
                toggle(false)
                ref.current.firstChild.focus()
              }}
            >
              {v || 'Automático'}
              {value === v && <Check size={15} />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
function Dialog({ title, close, children }) {
  const ref = useRef()
  useEffect(() => {
    ref.current.showModal()
    return () => ref.current?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
      aria-label={title}
    >
      <section>
        <div className="between">
          <h2>{title}</h2>
          <button className="round" aria-label="Cerrar" onClick={close}>
            <X size={19} />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  )
}

const briefLabels = {
  concept: 'Concepto',
  audience: 'Público',
  goal: 'Objetivo',
  variant: 'Variante de prueba',
  metric: 'Métrica',
}
const sceneLabels = {
  screen: 'En pantalla',
  shot: 'Plano',
  movement: 'Movimiento',
  transition: 'Transición',
  sound: 'Sonido',
}
const seconds = new Intl.NumberFormat('es', { maximumFractionDigits: 2 })
function isStoryboard(mode) {
  return mode === 'technical' || mode === 'silent'
}
function Directions({ data, labels }) {
  const fields = Object.entries(labels).filter(([key]) => data?.[key])
  if (!fields.length) return null
  return (
    <dl className="directions">
      {fields.map(([key, label]) => (
        <div key={key}>
          <dt>{label}</dt>
          <dd>{data[key]}</dd>
        </div>
      ))}
    </dl>
  )
}

function Structure({ result: { duration, beats, brief, mode } }) {
  return (
    <div className="structure">
      <Directions data={brief} labels={briefLabels} />
      <p className="plan">Plan de {duration} · Tiempos estimados</p>
      <ol>
        {beats.map((beat, i) => (
          <li key={i}>
            <h3>
              <span>
                {seconds.format(beat.start)}–{seconds.format(beat.end)} s
              </span>
              {beat.name}
            </h3>
            {isStoryboard(mode) ? (
              <Directions
                data={beat}
                labels={{ text: mode === 'silent' ? 'Acción' : 'Locución', ...sceneLabels }}
              />
            ) : (
              <p>{beat.text}</p>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}

function Script({ result }) {
  const hasStructure = !!result.beats?.length
  if (hasStructure && isStoryboard(result.mode)) return <Structure result={result} />
  return (
    <>
      <p className="script">{result.script}</p>
      {hasStructure && (
        <details className="breakdown" key={result.id}>
          <summary>
            Ver estructura <ChevronDown size={15} />
          </summary>
          <Structure result={result} />
        </details>
      )}
    </>
  )
}

function Sources({ research }) {
  if (!research) return null
  const sources = (research.sources || []).flatMap(({ title, url, provider }) => {
    try {
      const link = new URL(url)
      if (link.protocol !== 'https:' || link.username || link.password) return []
      return [{ title, link, provider }]
    } catch {
      return []
    }
  })
  const local = research.local || []
  if (!sources.length && !local.length)
    return (
      <p className="sourceNote">
        {research.query ? 'Sin referencias externas relevantes.' : 'Sin consulta externa.'} Revisa
        los datos del guion.
      </p>
    )
  const date = new Date(research.checkedAt)
  return (
    <details className="breakdown sources">
      <summary>
        {sources.length ? 'Fuentes consultadas (' + sources.length + ')' : 'Contexto local'}{' '}
        <ChevronDown size={15} />
      </summary>
      <div className="references">
        {research.googleSuggestions && (
          <iframe
            title="Búsquedas de Google"
            sandbox="allow-popups allow-popups-to-escape-sandbox"
            referrerPolicy="no-referrer"
            style={{ width: '100%', border: 0, height: 100 }}
            srcDoc={research.googleSuggestions}
          />
        )}
        <p>
          {Number.isFinite(date.getTime()) && (
            <time dateTime={research.checkedAt}>
              {date.toLocaleDateString('es', { dateStyle: 'long' })}
            </time>
          )}
          {research.query && ' · «' + research.query + '»'}
        </p>
        {!research.google && research.query && (
          <p>
            {research.suggestions
              ? 'Se consultaron sugerencias de Google para orientar el tema. '
              : ''}
            {research.webConfigured
              ? 'La búsqueda en Google no aportó referencias relevantes.'
              : 'La búsqueda web completa de Google no está configurada.'}
          </p>
        )}
        {!!local.length && <p>Base local de cultura general · {local.join(' · ')}</p>}
        {!sources.length && <p>No se usaron fuentes externas para los datos.</p>}
        <ul>
          {sources.map(({ title, link, provider }, i) => (
            <li key={i}>
              <a href={link.href} target="_blank" rel="noreferrer">
                {title || link.hostname} <ExternalLink aria-hidden="true" size={13} />
              </a>
              <small>{[provider, link.hostname].filter(Boolean).join(' · ')}</small>
            </li>
          ))}
        </ul>
        {import.meta.env.MODE === 'netlify' &&
          sources.some((s) => s.link.hostname === 'es.wikipedia.org') && (
            <p>
              Extractos adaptados de los colaboradores de Wikipedia ·{' '}
              <a
                target="_blank"
                rel="noreferrer"
                href="https://creativecommons.org/licenses/by-sa/4.0/deed.es"
              >
                CC BY-SA 4.0
              </a>
            </p>
          )}
      </div>
    </details>
  )
}

function runningTime(result, text) {
  if (isStoryboard(result.mode)) return result.duration
  const words = text.trim().split(/\s+/).filter(Boolean).length
  return Math.ceil(words / 2.45) + ' s'
}

function App() {
  const [dark, setDark] = useState(() => read('dark', false))
  const [cloud, setCloud] = useState(false)
  const [rated, setRated] = useState(null)
  const [draft, setDraft] = useState(empty)
  const [menu, setMenu] = useState(null)
  const [dialog, setDialog] = useState('')
  const [saved, setSaved] = useState(() => read('guiones', []))
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState('')
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')
  const [undo, setUndo] = useState(null)
  const [copied, setCopied] = useState(false)
  const [deleting, setDeleting] = useState(null)
  const mainContent = useRef()
  const area = useRef(),
    cancel = useRef()
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    write('dark', dark)
  }, [dark])
  useEffect(() => {
    setError('')
    setCopied(false)
    setEditing(false)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [result])
  function updateSaved(next) {
    setSaved(next)
    if (!write('guiones', next))
      setError('El navegador no permite guardar el historial. Descarga tu guion para conservarlo.')
  }
  function save(next) {
    setResult(next)
    updateSaved([next, ...saved.filter((x) => x.id !== next.id)].slice(0, 50))
  }
  function reset(clear = true) {
    cancel.current?.abort()
    setBusy(false)
    setResult(null)
    setUndo(null)
    setError('')
    setMenu(null)
    if (clear) setDraft(empty)
    else requestAnimationFrame(() => area.current?.focus())
  }
  async function generate(action = '') {
    if (busy) return
    if (!draft.idea.trim()) {
      setError('Escribe una idea para empezar.')
      area.current.focus()
      return
    }
    setError('')
    setBusy('research')
    setPreview('')
    setMenu(null)
    const controller = new AbortController()
    cancel.current = controller
    try {
      const p = {
        ...draft,
        cloud,
        idea: draft.idea.trim(),
        action,
        script: result?.script,
        beats: result?.beats,
        mode: result?.mode,
      }
      let final
      if (import.meta.env.MODE === 'netlify') {
        const { generateOnDevice } = await import('./browser-generate.js')
        final = await generateOnDevice(p, controller.signal, (data) => {
          if (controller.signal.aborted) return
          if (data.status) setBusy(data.status)
          if (data.partial) setPreview(data.partial)
        })
      } else {
        const response = await fetch('/api/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(p),
          signal: controller.signal,
        })
        if (!response.ok) throw new Error((await response.json()).error)
        const stream = response.body.pipeThrough(new TextDecoderStream()).getReader()
        let pending = ''
        while (true) {
          const { done, value } = await stream.read()
          if (controller.signal.aborted) return
          if (done) break
          pending += value
          const lines = pending.split('\n')
          pending = lines.pop()
          for (const line of lines) {
            const data = JSON.parse(line)
            if (data.error) throw new Error(data.error)
            if (data.status === 'research' || data.status === 'writing') setBusy(data.status)
            if (data.partial) setPreview(data.partial)
            if (data.script) final = data
          }
        }
      }
      if (!final) throw new Error('Se cortó la conexión. Inténtalo de nuevo.')
      if (controller.signal.aborted) return
      setUndo(result)
      save({
        ...draft,
        ...final,
        id: result?.id || crypto.randomUUID?.() || String(Date.now()),
        date: Date.now(),
      })
      setDraft({ ...draft, duration: final.duration })
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e instanceof TypeError ? 'No se pudo conectar. Inténtalo de nuevo.' : e.message)
    } finally {
      if (!controller.signal.aborted) setBusy(false)
    }
  }
  function surprise() {
    const pool = suggestions.filter((x) => x !== draft.idea)
    setDraft({ ...draft, idea: pool[Math.floor(Math.random() * pool.length)] })
    setError('')
    area.current.focus()
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(result.script)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('Selecciona el guion y cópialo desde el navegador.')
    }
  }
  function download() {
    const a = document.createElement('a')
    a.download = 'Guion.txt'
    a.href = URL.createObjectURL(new Blob([result.script], { type: 'text/plain;charset=utf-8' }))
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const close = () => {
    setDialog('')
    setDeleting(null)
  }
  const alert = error && (
    <div className="alert" role="alert">
      <CircleAlert size={17} />
      {error}
    </div>
  )
  return (
    <div className="page">
      <header className="between">
        <button className="brand" onClick={() => reset()} aria-label="Guion, inicio">
          <span />
          Guion
        </button>
        <nav>
          <button onClick={() => setDialog('Mis guiones')} className="history">
            <History size={17} />
            Mis guiones
          </button>
          <button
            onClick={() => setDark(!dark)}
            className="round theme"
            aria-label={dark ? 'Modo claro' : 'Modo oscuro'}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </nav>
      </header>
      <AdSpaces position="top" />
      <div className="work">
        <AdSpaces position="left" content={mainContent} />
        <main ref={mainContent}>
          {!result && !busy ? (
            <div className="home enter">
              <Hero />
              <form
                className="sheet"
                onSubmit={(e) => {
                  e.preventDefault()
                  generate()
                }}
              >
                <textarea
                  ref={area}
                  rows="3"
                  aria-label="Idea para el video"
                  placeholder="¿Sobre qué quieres hacer un video?"
                  value={draft.idea}
                  onChange={(e) => {
                    setDraft({ ...draft, idea: e.target.value })
                    setError('')
                  }}
                  maxLength={maxIdea}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                      e.preventDefault()
                      generate()
                    }
                  }}
                />
                {draft.idea.length > maxIdea * 0.9 && (
                  <small>
                    {draft.idea.length}/{maxIdea}
                  </small>
                )}
                <div className="toolbar between">
                  <div className="filters">
                    {filters.map(([field, label, Icon]) => (
                      <Picker
                        key={field}
                        {...{ field, label, Icon }}
                        open={menu === field}
                        toggle={(on) => setMenu(on ? field : null)}
                        value={draft[field]}
                        set={(v) => setDraft({ ...draft, [field]: v })}
                      />
                    ))}
                  </div>
                  <button className="primary" type="submit">
                    <Sparkles size={18} />
                    Generar guion
                  </button>
                </div>
              </form>
              {alert}
              {import.meta.env.MODE === 'netlify' && (
                <label className="cloudChoice">
                  <input
                    type="checkbox"
                    checked={cloud}
                    onChange={(e) => setCloud(e.target.checked)}
                  />{' '}
                  Usar Gemini y enviar mi idea y revisiones a Google
                </label>
              )}
              <button className="inspire" onClick={surprise}>
                <Dices size={18} />
                Dame una idea
              </button>
            </div>
          ) : (
            <section className="output enter">
              <div className="between back">
                <button onClick={() => reset(false)}>
                  <ArrowLeft size={16} />
                  Editar idea
                </button>
                <button onClick={() => reset()}>
                  <Plus size={17} />
                  Nuevo guion
                </button>
              </div>
              <div className="sheet">
                {busy ? (
                  <div className="writing" role="status">
                    <h2>
                      <Sparkles size={24} />
                      {busy === 'research'
                        ? 'Investigando el tema'
                        : result
                          ? 'Mejorando tu guion'
                          : 'Escribiendo tu guion'}
                      <span>…</span>
                    </h2>
                    {preview ? (
                      <p className="script">{preview}</p>
                    ) : (
                      <div className="skeleton">
                        <i />
                        <i />
                        <i />
                      </div>
                    )}
                    <button
                      className="filter"
                      onClick={() => {
                        cancel.current.abort()
                        setBusy(false)
                      }}
                    >
                      <Square size={13} />
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="between resultTop">
                      <h2>Tu guion</h2>
                      {!editing && (
                        <div className="quick">
                          {undo && (
                            <button
                              className="round"
                              aria-label="Deshacer cambio"
                              title="Deshacer cambio"
                              onClick={() => {
                                save(undo)
                                setDraft({ ...draft, duration: undo.duration })
                                setUndo(null)
                              }}
                            >
                              <RotateCcw size={17} />
                            </button>
                          )}
                          <button
                            className="round"
                            aria-label="Editar guion"
                            title="Editar guion"
                            onClick={() => {
                              setText(result.script)
                              setEditing(true)
                            }}
                          >
                            <Pencil size={17} />
                          </button>
                          <button
                            className="round"
                            aria-label="Descargar guion"
                            title="Descargar guion"
                            onClick={download}
                          >
                            <Download size={18} />
                          </button>
                          <button className="primary" onClick={copy}>
                            {copied ? <Check size={16} /> : <Copy size={16} />}
                            {copied ? 'Copiado' : 'Copiar'}
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="meta">
                      <Clock3 size={14} />
                      {[
                        '≈ ' + runningTime(result, editing ? text : result.script),
                        result.mode === 'technical' && 'Guion técnico',
                        result.mode === 'silent' && 'Sin voz',
                        result.format,
                        result.tone,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                      {import.meta.env.MODE === 'netlify' && result.engine && (
                        <button className="engine" onClick={() => setDialog('Motor de escritura')}>
                          {result.engine} <ChevronDown size={14} />
                        </button>
                      )}
                    </div>
                    {editing ? (
                      <>
                        <textarea
                          className="script"
                          autoFocus
                          value={text}
                          aria-label="Editar guion"
                          maxLength={maxScript}
                          onChange={(e) => setText(e.target.value)}
                        />
                        <div className="quick">
                          <button className="filter" onClick={() => setEditing(false)}>
                            Cancelar
                          </button>
                          <button
                            className="primary"
                            disabled={!text.trim()}
                            onClick={() => {
                              if (text.trim() === result.script.trim()) {
                                setEditing(false)
                                return
                              }
                              setUndo(result)
                              save({
                                ...result,
                                script: text.trim(),
                                beats: undefined,
                                brief: undefined,
                                date: Date.now(),
                              })
                            }}
                          >
                            Guardar
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        {result.fallback && cloud && (
                          <p className="sourceNote">
                            Gemini no pudo completar la respuesta. Usamos el modo local.
                          </p>
                        )}
                        <Script result={result} />
                        <Sources key={result.id} research={result.research} />
                        {result.engine === 'Gemini Flash Lite' && result.beats && (
                          <div className="feedback">
                            {rated === result.date || result.rated ? (
                              'Gracias por valorar el gancho.'
                            ) : (
                              <>
                                ¿Te sirvió el gancho?{' '}
                                {['Sí', 'No'].map((label, i) => (
                                  <button
                                    key={label}
                                    className="filter"
                                    onClick={() => {
                                      vote(result, i === 0)
                                      setRated(result.date)
                                      save({ ...result, rated: true })
                                    }}
                                  >
                                    {label}
                                  </button>
                                ))}
                              </>
                            )}
                          </div>
                        )}
                        <div className="improve">
                          {Object.entries(actions).map(([key, label]) => {
                            const Icon = icons[key]
                            return (
                              <button key={key} className="filter" onClick={() => generate(key)}>
                                <Icon size={16} />
                                {label}
                              </button>
                            )
                          })}
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
              {alert}
              {!busy && (
                <p className="notice">
                  La IA puede cometer errores. Revisa los datos antes de publicar.
                </p>
              )}
            </section>
          )}
        </main>
        <AdSpaces position="right" content={mainContent} />
      </div>
      <AdSpaces position="bottom" />
      <footer className="between">
        <span>© {new Date().getFullYear()} Guion</span>
        <nav>
          <button onClick={() => setDialog('Privacidad')}>Privacidad</button>
          <button onClick={() => setDialog('Términos')}>Términos</button>
        </nav>
      </footer>
      {dialog && (
        <Dialog title={dialog} close={close}>
          {dialog === 'Mis guiones' ? (
            <>
              <p>
                {saved.length
                  ? 'Tus últimos 50 guiones se guardan en este navegador.'
                  : 'Todavía no tienes guiones. Al generar el primero, aparecerá aquí.'}
              </p>
              {saved.map((x) => (
                <div className="record" key={x.id}>
                  <button
                    onClick={() => {
                      reset()
                      setResult(x)
                      setDraft({
                        idea: x.idea,
                        format: x.format,
                        duration: x.duration,
                        tone: x.tone,
                      })
                      close()
                    }}
                  >
                    <span>{x.idea}</span>
                    <small>
                      {new Date(x.date).toLocaleDateString('es')} · {x.duration}
                    </small>
                  </button>
                  {deleting === x.id ? (
                    <>
                      <button onClick={() => setDeleting(null)}>Cancelar</button>
                      <button
                        className="remove"
                        onClick={() => {
                          updateSaved(saved.filter((s) => s.id !== x.id))
                          if (result?.id === x.id) reset()
                          setDeleting(null)
                        }}
                      >
                        Eliminar
                      </button>
                    </>
                  ) : (
                    <button
                      className="round"
                      aria-label="Eliminar guion"
                      onClick={() => setDeleting(x.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              ))}
            </>
          ) : import.meta.env.MODE === 'netlify' && dialog === 'Motor de escritura' ? (
            <Engine
              result={result}
              regenerate={() => {
                close()
                generate('redo')
              }}
            />
          ) : dialog === 'Privacidad' ? (
            <Privacy />
          ) : (
            <>
              <p>
                Puedes usar y editar tus guiones. Revisa los hechos, las cifras y los derechos sobre
                los materiales antes de publicar. La IA puede cometer errores y la duración es
                orientativa.
              </p>
              <p>
                Usa únicamente contenido que tengas permiso para procesar. No incluyas datos
                confidenciales.
              </p>
            </>
          )}
        </Dialog>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<App />)
