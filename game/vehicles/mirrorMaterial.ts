import { ShaderMaterial, Vector2, Vector4, type Texture } from 'three';

/**
 * Screen-space mirror panel: draws `map` (flipped left↔right, like a real mirror) inside
 * `rect` (NDC: x0, y0, x1, y1) with a dark housing frame. Ignores the camera entirely,
 * so it sits on top of the cab view without being placed in the world.
 */
export function createMirrorMaterial(map: Texture): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      map: { value: map },
      rect: { value: new Vector4(-1, -1, 1, 1) },
      /** Frame thickness as a fraction of the panel (x, y). */
      border: { value: new Vector2(0.06, 0.04) },
    },
    vertexShader: /* glsl */ `
      uniform vec4 rect;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(mix(rect.xy, rect.zw, uv), 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform vec2 border;
      varying vec2 vUv;
      void main() {
        vec2 inner = (vUv - border) / (1.0 - 2.0 * border);
        if (inner.x < 0.0 || inner.x > 1.0 || inner.y < 0.0 || inner.y > 1.0) {
          gl_FragColor = vec4(0.07, 0.075, 0.085, 1.0);
        } else {
          gl_FragColor = vec4(texture2D(map, vec2(1.0 - inner.x, inner.y)).rgb, 1.0);
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    depthTest: false,
    depthWrite: false,
  });
}
