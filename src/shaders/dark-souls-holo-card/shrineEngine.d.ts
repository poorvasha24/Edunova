import type * as THREE from "three";

export interface ShrineScanState {
  on: boolean;
  o: THREE.Vector3;
  v: number;
  t1: number;
  K2: number;
  e2: number;
  t: number;
  hide: number;
  cool: number;
  lens: number;
  lensR: number;
  lensUV: THREE.Vector2;
  sculpt: THREE.Vector4;
}

export interface ShrineInstance {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  LOOK: {
    occlude?: () => void;
    wire?: { scene: THREE.Scene };
    scan: ShrineScanState;
    [key: string]: unknown;
  };
  frame: (name: "side" | "behind", ox?: number) => void;
  resize: (w: number, h: number) => void;
  render: (t: number, aspect: number, lean?: { x: number; y: number }) => void;
  setGrow: (k: number) => void;
  setLoop: (k: number, t?: number) => void;
  grace: THREE.Vector3;
  scanFrom: THREE.Vector3;
  axisPoint: (ndc: THREE.Vector2, out?: THREE.Vector3) => THREE.Vector3;
  scan: ShrineScanState;
  texture: THREE.Texture | undefined;
  dispose: () => void;
}

export function createShrine(
  renderer: THREE.WebGLRenderer,
  opts?: { greatsword?: boolean }
): Promise<ShrineInstance>;
