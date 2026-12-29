import React, { useEffect, useRef, useState } from 'react'

const publisher = document.querySelector('meta[name="google-adsense-account"]')?.content
const active = /^ca-pub-\d{16}$/.test(publisher)
const slots = {
  top: import.meta.env.VITE_ADSENSE_TOP,
  bottom: import.meta.env.VITE_ADSENSE_BOTTOM,
  left: import.meta.env.VITE_ADSENSE_LEFT,
  right: import.meta.env.VITE_ADSENSE_RIGHT,
  leftLower: import.meta.env.VITE_ADSENSE_LEFT_LOWER,
  rightLower: import.meta.env.VITE_ADSENSE_RIGHT_LOWER,
}

function Unit({ position, slot }) {
  const ref = useRef()
  useEffect(() => {
    const el = ref.current
    if (!el) return
    function request() {
      if (!el.isConnected || !el.offsetWidth || el.hasAttribute('data-adsbygoogle-status')) return
      try {
        ;(window.adsbygoogle = window.adsbygoogle || []).push({})
      } catch {
        // An unavailable ad service must not interrupt writing or editing.
      }
    }
    if (!('IntersectionObserver' in window)) {
      request()
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || !el.offsetWidth) return
        observer.disconnect()
        request()
      },
      { rootMargin: '320px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return (
    <div className="sponsor-unit" data-position={position}>
      <span>Publicidad</span>
      <ins ref={ref} className="adsbygoogle" data-ad-client={publisher} data-ad-slot={slot} />
    </div>
  )
}

// Auto ads work independently. Never use a publisher ID as an ad-slot ID.
export function AdSpaces({ position, content }) {
  const side = position === 'left' || position === 'right'
  const slot = slots[position]
  const lower = side && slots[position + 'Lower']
  const hasSlot = /^\d+$/.test(slot)
  const hasLower = /^\d+$/.test(lower)
  const [visible, setVisible] = useState(false)
  const [long, setLong] = useState(false)
  useEffect(() => {
    if (!active || !(hasSlot || hasLower)) return
    const media = matchMedia(side ? '(min-width: 1240px)' : '(min-width: 320px)')
    const update = () => setVisible(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [hasSlot, hasLower, side])
  useEffect(() => {
    if (!visible || !hasLower || !content?.current || !('ResizeObserver' in window)) return
    // Observe only the content, so a tall ad cannot trigger another placement.
    const observer = new ResizeObserver(([entry]) => setLong(entry.contentRect.height >= 1360))
    observer.observe(content.current)
    return () => observer.disconnect()
  }, [visible, hasLower, content])
  if (!visible || !(hasSlot || (hasLower && long))) return null
  return (
    <aside className={'sponsor-area ' + position} aria-label="Publicidad">
      {hasSlot && <Unit position={position} slot={slot} />}
      {hasLower && long && <Unit position={position + 'Lower'} slot={lower} />}
    </aside>
  )
}

export function Privacy() {
  return (
    <>
      <p>
        {import.meta.env.MODE === 'netlify'
          ? 'Por defecto redactas en tu dispositivo. Si activas Gemini, Google recibe la idea, las revisiones y las referencias para generar la locución. Evita datos privados. Las valoraciones ajustan el tipo de gancho en este navegador y en la comunidad. Supabase contabiliza el formato, el tipo de gancho y el voto. Un código aleatorio de un solo uso vence a las 24 horas. La base de votos no recibe el texto.'
          : 'Procesamos tu idea y el texto que quieras mejorar en el servidor de Guion.'}{' '}
        El historial de los últimos 50 guiones y el tema elegido se guardan solo en este navegador.
        Puedes borrar cada guion desde «Mis guiones».
      </p>
      <p>
        {import.meta.env.MODE === 'netlify'
          ? 'Para investigar, enviamos palabras clave a Wikimedia y, a través de Netlify, a las sugerencias de Google. Puedes incluir «sin investigar» para omitir estas consultas.'
          : 'Para investigar el tema, enviamos términos breves de búsqueda a Google (sugerencias o el buscador) y a Wikimedia. Podemos usar Serper para consultar Google.'}{' '}
        Evita incluir datos personales o confidenciales en tu idea y en el guion.
      </p>
      {active ? (
        <p>
          Google AdSense puede usar cookies y datos del dispositivo para mostrar y medir anuncios.
          Consulta la{' '}
          <a
            href="https://policies.google.com/technologies/partner-sites?hl=es"
            target="_blank"
            rel="noreferrer"
          >
            política de Google
          </a>
          .
        </p>
      ) : (
        <p>No hay publicidad activa.</p>
      )}
    </>
  )
}
