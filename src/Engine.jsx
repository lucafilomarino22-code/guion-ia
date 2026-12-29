import React, { useEffect, useRef, useState } from 'react'
import { hasWebModel, loadWebModel, unloadWebModel } from './web-model.js'

export function Engine({ result, regenerate }) {
  const [loaded, setLoaded] = useState(hasWebModel)
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState('')
  const current = useRef()
  useEffect(() => () => current.current?.abort(), [])
  async function enable() {
    const control = new AbortController()
    current.current = control
    setProgress(0)
    setError('')
    try {
      await loadWebModel(control.signal, setProgress)
      setLoaded(true)
    } catch (e) {
      if (!control.signal.aborted)
        setError(
          e.message.startsWith('Este navegador') ||
            e.message.startsWith('La tarjeta') ||
            e.message.startsWith('El navegador')
            ? e.message
            : 'No se pudo cargar Qwen. Comprueba la conexión y la memoria disponible.',
        )
    } finally {
      setProgress(null)
    }
  }
  return (
    <>
      <p>
        Este guion se creó con <strong>{result.engine}</strong>.{' '}
        {result.fallback && 'El modelo no pudo completar un guion válido.'}
      </p>
      <p>
        Gemini puede redactar la locución si lo activas al escribir la idea. Los planos se preparan
        localmente. Sin Gemini, usamos la IA en español del navegador si ya está instalada. El modo
        ligero combina un clasificador de estilos, plantillas y datos del tema. Funciona sin
        descargar un modelo.
      </p>
      {loaded ? (
        <>
          <p>Qwen3 4B está activo en esta pestaña. El modelo se ejecuta en tu dispositivo.</p>
          <div className="improve">
            <button className="primary" onClick={regenerate}>
              Regenerar con Qwen
            </button>
            <button
              className="filter"
              onClick={async () => {
                await unloadWebModel()
                setLoaded(false)
              }}
            >
              Desactivar
            </button>
          </div>
        </>
      ) : !navigator.gpu ? (
        <p>
          Para usar el modelo opcional Qwen3 4B necesitas un navegador y una GPU compatibles con
          WebGPU.
        </p>
      ) : (
        <>
          <p>
            Qwen3 4B es opcional. Descarga unos 2,5 GB desde Hugging Face, jsDelivr y GitHub.
            Requiere WebGPU y unos 4 GB de memoria gráfica. Los archivos pueden quedar en la caché
            del navegador.
          </p>
          {progress === null ? (
            <button className="primary" onClick={enable}>
              Descargar y activar Qwen
            </button>
          ) : (
            <button className="filter" onClick={() => current.current.abort()}>
              Cancelar descarga · {progress} %
            </button>
          )}
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </>
  )
}
