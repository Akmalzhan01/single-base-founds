import { useCurrentFrame, useVideoConfig } from 'remotion';
import { buildCamel, poseCamel, type CamelPose } from './builders';
import { lights, Three } from './World';

/** Shaffof fondagi tuya. view: 'full' — butun bo'yi, 'bust' — bosh va bo'yin (yaqindan). */
export function Camel3D({ size, view = 'full', pose, style }: {
  size: number;
  view?: 'full' | 'bust';
  pose: (t: number, frame: number) => Omit<CamelPose, 't'>;
  style?: React.CSSProperties;
}) {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  void frame;
  return (
    <Three
      width={size}
      height={size}
      style={{ filter: 'drop-shadow(0 22px 22px rgba(12,61,37,.22))', ...style }}
      setup={({ scene, M }) => {
        lights(scene, 4);
        const camel = buildCamel(M);
        scene.add(camel.root);
        return camel;
      }}
      update={({ camera }, camel, f) => {
        const t = f / fps;
        const ps = pose(t, f);
        poseCamel(camel, { t, ...ps });
        if (view === 'full') {
          camera.fov = 24;
          camera.position.set(0.25, 2.2, 10.4);
          camera.lookAt(0.2, 1.62, 0);
        } else {
          camera.fov = 22;
          // bosh qayerga burilgan bo'lsa, kamera o'sha yerni markazda ushlaydi
          const a = ps.heading ?? 0;
          const hx = 1.3 * Math.cos(a);
          const hz = -1.3 * Math.sin(a);
          camera.position.set(hx, 2.62, hz + 5.4);
          camera.lookAt(hx, 2.36, hz);
        }
        camera.updateProjectionMatrix();
      }}
    />
  );
}
