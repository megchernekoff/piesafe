'use client'
import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, Link2, Sparkles, Loader2, Check, X, BookmarkPlus } from 'lucide-react'

type Panel = 'url' | 'prompt' | null

export default function QuickActions() {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [panel, setPanel] = useState<Panel>(null)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null)
  const [preview, setPreview] = useState<Record<string, unknown> | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  function openPanel(p: Panel) {
    setPanel(prev => prev === p ? null : p)
    setInput('')
    setResult(null)
    setPreview(null)
    setSaved(false)
  }

  async function savePreview() {
    if (!preview || saving) return
    setSaving(true)
    const res = await fetch('/api/recipes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(preview),
    })
    const data = await res.json()
    setSaving(false)
    if (data.duplicate) {
      setResult({ ok: false, message: `You already have "${data.existing.title}" saved.` })
    } else {
      setSaved(true)
    }
  }

  function handlePhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = ev => {
      try {
        sessionStorage.setItem('quick-camera-photo', JSON.stringify({ data: ev.target?.result, name: file.name, type: file.type }))
      } catch { /* storage full */ }
      router.push('/recipes?tab=photo&fromCamera=1')
    }
    reader.readAsDataURL(file)
  }

  async function submit() {
    if (!input.trim() || loading) return
    setLoading(true)
    setResult(null)
    try {
      if (panel === 'url') {
        const res = await fetch('/api/import-url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: input.trim() }),
        })
        const data = await res.json()
        if (data.duplicate) {
          setResult({ ok: false, message: `You already have "${data.existing.title}" saved.` })
        } else if (data.error) {
          setResult({ ok: false, message: data.error })
        } else {
          setResult({ ok: true, message: `Saved "${data.recipe?.title || 'recipe'}" to your box!` })
          setInput('')
        }
      } else if (panel === 'prompt') {
        const res = await fetch('/api/recipes/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: input.trim(), history: [] }),
        })
        const data = await res.json()
        if (data.error) {
          setResult({ ok: false, message: data.error })
        } else if (data.recipe) {
          setPreview(data.recipe)
          setInput('')
        } else {
          setResult({ ok: false, message: 'No recipe generated — try being more specific.' })
        }
      }
    } catch {
      setResult({ ok: false, message: 'Something went wrong — try again.' })
    }
    setLoading(false)
  }

  const tiles = [
    { id: null as Panel,     icon: Camera,    label: 'Add photo',   action: () => fileInputRef.current?.click() },
    { id: 'url' as Panel,    icon: Link2,     label: 'From URL',    action: () => openPanel('url') },
    { id: 'prompt' as Panel, icon: Sparkles,  label: 'From prompt', action: () => openPanel('prompt') },
  ]

  return (
    <div style={{ marginBottom: '1.75rem' }}>
      <input ref={fileInputRef} type="file" accept="image/*" capture="environment"
        style={{ display: 'none' }} onChange={handlePhoto} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', marginBottom: panel ? '0.75rem' : 0 }}>
        {tiles.map(({ id, icon: Icon, label, action }) => (
          <button key={label} onClick={action} style={{
            background: panel === id && id !== null ? 'var(--lavender)' : 'var(--parchment)',
            border: `1px solid ${panel === id && id !== null ? 'var(--lavender)' : 'var(--stone-dark)'}`,
            borderRadius: 12,
            padding: '1rem 0.5rem',
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem',
            cursor: 'pointer',
          }}>
            <Icon size={22} style={{ color: panel === id && id !== null ? 'white' : 'var(--lavender)' }} />
            <span style={{ fontSize: '0.72rem', color: panel === id && id !== null ? 'rgba(255,255,255,0.85)' : 'var(--ink-light)', textAlign: 'center', lineHeight: 1.3 }}>{label}</span>
          </button>
        ))}
      </div>

      {panel && (
        <div style={{ background: 'var(--parchment)', border: '1px solid var(--stone-dark)', borderRadius: 12, padding: '0.85rem 1rem' }}>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {panel === 'url' ? (
              <input className="input" value={input} onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && submit()}
                placeholder="Paste a recipe URL…"
                style={{ flex: 1, fontSize: '0.875rem' }} autoFocus />
            ) : (
              <textarea className="textarea" value={input} onChange={e => setInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && e.metaKey) submit() }}
                placeholder="Describe the recipe you want…"
                style={{ flex: 1, fontSize: '0.875rem', minHeight: '64px', resize: 'none' }} autoFocus />
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <button className="btn-primary" onClick={submit} disabled={loading || !input.trim()}
                style={{ padding: '0.65rem 0.85rem' }}>
                {loading ? <Loader2 size={14} style={{ animation: 'spin 0.7s linear infinite' }} /> : '→'}
              </button>
              <button className="btn-ghost" onClick={() => { setPanel(null); setInput(''); setResult(null) }}
                style={{ padding: '0.65rem 0.85rem' }}>
                <X size={14} />
              </button>
            </div>
          </div>
          {preview && (
            <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid var(--stone-dark)' }}>
              <div className="serif" style={{ fontSize: '1.1rem', fontWeight: 400, marginBottom: '0.2rem' }}>{String(preview.title)}</div>
              {!!preview.description && <p style={{ fontSize: '0.8rem', color: 'var(--ink-light)', marginBottom: '0.6rem', lineHeight: 1.5 }}>{String(preview.description)}</p>}
              {Array.isArray(preview.ingredients) && preview.ingredients.length > 0 && (
                <ul style={{ paddingLeft: '1.1rem', fontSize: '0.78rem', color: 'var(--ink-light)', marginBottom: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  {(preview.ingredients as string[]).slice(0, 6).map((ing, i) => <li key={i}>{ing}</li>)}
                  {(preview.ingredients as string[]).length > 6 && <li style={{ listStyle: 'none', marginLeft: '-1.1rem', color: 'var(--ink-light)', opacity: 0.6 }}>+ {(preview.ingredients as string[]).length - 6} more</li>}
                </ul>
              )}
              {saved ? (
                <p style={{ fontSize: '0.8rem', color: 'var(--olive)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Check size={13} /> Saved to your recipe box!</p>
              ) : (
                <button className="btn-primary" onClick={savePreview} disabled={saving} style={{ fontSize: '0.82rem' }}>
                  {saving ? <><Loader2 size={13} style={{ animation: 'spin 0.7s linear infinite' }} /> Saving…</> : <><BookmarkPlus size={13} /> Add to recipe box</>}
                </button>
              )}
            </div>
          )}
          {result && (
            <p style={{ fontSize: '0.8rem', marginTop: '0.6rem', color: result.ok ? 'var(--olive)' : 'var(--terracotta)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              {result.ok && <Check size={13} />}
              {result.message}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
