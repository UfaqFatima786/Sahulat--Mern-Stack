import { useMemo } from 'react';
import { Particles, ParticlesProvider } from '@tsparticles/react';
import { loadSlim } from '@tsparticles/slim';

export default function ParticlesBackground({ theme, enabled = true, embedded = false }) {
  const options = useMemo(() => {
    const colors = theme === 'dark'
      ? ['#fb7185', '#fb923c', '#f472b6']
      : ['#be123c', '#c2410c', '#be185d'];

    return {
      background: { color: { value: 'transparent' } },
      detectRetina: true,
      fullScreen: { enable: false },
      fpsLimit: 40,
      interactivity: { events: { onClick: { enable: false }, onHover: { enable: false } } },
      particles: {
        color: { value: colors },
        links: {
          color: theme === 'dark' ? '#fb7185' : '#e11d48',
          distance: 165,
          enable: true,
          opacity: theme === 'dark' ? 0.28 : 0.17,
          width: 1,
        },
        move: { enable: true, speed: 0.65 },
        number: { value: 42 },
        opacity: { value: 0.72 },
        shape: { type: 'circle' },
        size: { value: { min: 1.5, max: 3.5 } },
      },
    };
  }, [theme]);

  if (!enabled || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;

  return (
    <div className={`particle-field${embedded ? ' particle-field-embedded' : ''}`} aria-hidden="true">
      <ParticlesProvider init={loadSlim}>
        <Particles id="sahulat-particles" className="particle-canvas" options={options} />
      </ParticlesProvider>
    </div>
  );
}
