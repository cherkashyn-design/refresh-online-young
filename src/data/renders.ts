// «renders» look helpers (server-side, used in component frontmatter only).
// A render is used only when its file exists in public/img/renders/, so the look degrades to the normal
// photo / live 3D until the Blender session delivers it.
import { existsSync } from 'node:fs';
import { isRenders, renderSrc } from './look';

/** Render path for a product image or a name, when that render file exists; otherwise null. */
export const render = (nameOrPath: string) => {
  const src = renderSrc(nameOrPath);
  return existsSync(`public${src}`) ? src : null;
};

/** Same, but only on the renders look. */
export const renderOn = (url: URL, nameOrPath: string) => (isRenders(url) ? render(nameOrPath) : null);
