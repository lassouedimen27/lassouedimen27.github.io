// Live preview: the real public page, loaded in a frame with ?preview=1, receives the draft by message
// each time it changes. Nothing is published until "Publier" is pressed.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Content } from '../lib/types';
import { config } from './api';
import { Btn } from '../shared/admin-ui';

const DEVICES = [
  { id: 'desktop', label: 'Ordinateur', icon: 'monitor', width: 1280 },
  { id: 'tablet', label: 'Tablette', icon: 'tablet', width: 820 },
  { id: 'phone', label: 'Téléphone', icon: 'phone', width: 390 },
] as const;

export function Preview({ content, section, onClose }: { content: Content; section?: string; onClose?: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const ready = useRef(false);
  const latest = useRef(content);
  const sent = useRef<Content | null>(null);
  const [device, setDevice] = useState<(typeof DEVICES)[number]['id']>(innerWidth < 700 ? 'phone' : 'desktop');
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  latest.current = content;
  const sectionRef = useRef(section);
  sectionRef.current = section;

  const send = () => {
    if (!ready.current || sent.current === latest.current) return;
    sent.current = latest.current;
    frame.current?.contentWindow?.postMessage({ type: 'il-preview', content: latest.current, updatedAt: new Date().toISOString() }, location.origin);
  };

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow) return;
      if (e.data?.type === 'il-preview-ready') {
        ready.current = true;
        sent.current = null; // a reloaded frame needs the draft again
        send();
        if (sectionRef.current) frame.current?.contentWindow?.postMessage({ type: 'il-scroll', section: sectionRef.current, smooth: false }, location.origin);
      }
    };
    addEventListener('message', onMsg);
    return () => removeEventListener('message', onMsg);
  }, []);

  useEffect(() => {
    const t = setTimeout(send, 180);
    return () => clearTimeout(t);
  }, [content]);

  useEffect(() => {
    if (section && ready.current) frame.current?.contentWindow?.postMessage({ type: 'il-scroll', section, smooth: true }, location.origin);
  }, [section]);


  // Measure the box before the frame is first drawn: resizing the frame later would interrupt its scrolling.
  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setSize((s) => (s && Math.abs(s.w - r.width) < 1 && Math.abs(s.h - r.height) < 1 ? s : { w: r.width, h: r.height }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const width = DEVICES.find((d) => d.id === device)!.width;
  const scale = size ? Math.min(1, size.w / width) : 1;
  const src = `${config.base.replace(/\/?$/, '/')}?preview=1`;

  return (
    <div class="pv">
      <div class="pv-bar">
        <strong>Aperçu du brouillon</strong>
        <div class="pv-devices" role="group" aria-label="Taille de l’aperçu">
          {DEVICES.map((d) => (
            <Btn small variant="quiet" icon={d.icon} label={d.label} pressed={device === d.id} onClick={() => setDevice(d.id)} />
          ))}
        </div>
        {onClose && <Btn small variant="quiet" icon="close" label="Fermer l’aperçu" onClick={onClose} />}
      </div>
      <div class="pv-box" ref={box}>
        {size && size.w > 0 && (
          <iframe
            ref={frame}
            src={src}
            title="Aperçu du site avec les modifications non publiées"
            style={{ width: `${width}px`, height: `${Math.round(size.h / scale)}px`, transform: `translateX(-50%) scale(${scale})` }}
          />
        )}
      </div>
    </div>
  );
}
