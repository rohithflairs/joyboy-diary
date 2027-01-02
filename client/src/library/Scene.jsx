import { Canvas, useFrame, useThree, useLoader } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei/core/Gltf.js";
import { useProgress } from "@react-three/drei/core/Progress.js";
import { RoundedBox } from "@react-three/drei/core/RoundedBox.js";
import { useEffect, useLayoutEffect, useMemo, useRef, Suspense } from "react";
import * as T from "three";
import { gsap } from "gsap";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { binding, hides, threads } from "./art.js";
import { makeRoom, paint, glowMap, places } from "./room.js";

function AssetProgress({ onAssets }) {
  const total = useProgress((s) => s.loaded);
  useEffect(() => onAssets(Math.min(total, 3)), [total]);
  return null;
}
const clamp = T.MathUtils.clamp;
// A long frame on a software renderer must not stretch a one-second
// book transition into a long wait before the diary becomes interactive.
gsap.ticker.lagSmoothing(0);
const smooth = gsap.parseEase("power2.inOut");
const metrics = new URLSearchParams(location.search).has("metrics");
const home = { yaw: 0, pitch: 0, zoom: 1, pan: 0, lift: 0 };
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function Volume({ book, hide, position, index, rig }) {
  const node = useRef();
  const maps = useMemo(
    () => [false, true].map((side) => paint(binding(book, side, hide.image))),
    [book, hide],
  );
  useEffect(() => () => maps.forEach((m) => m.dispose()), [maps]);
  const rest = 0.3 - position[0] * 0.027;
  useFrame(({ camera, viewport }, delta) => {
    const { current: r } = rig;
    const t = r.book === book.id ? r.progress : 0;
    const o = node.current;
    const target = r.hover === book.id && !r.book;
    const hoverHeight = target && !reduced() ? 0.235 : 0;
    o.userData.lift = T.MathUtils.damp(o.userData.lift || 0, hoverHeight, 17, Math.min(0.1, delta));
    if (Math.abs(o.userData.lift - hoverHeight) > 0.003) rig.current.invalidate?.();
    o.position.set(...position);
    o.position.z += o.userData.lift;
    o.rotation.set(-0.047, rest, 0);
    if (r.drag === book.id) {
      o.position.x += r.shift;
      o.position.y += r.rise;
      o.position.z += 0.62;
      o.rotation.y = 0;
    }
    if (t > 0) {
      const pull = smooth(Math.min(1, t * 2.9)),
        fly = smooth(clamp((t - 0.2) / 0.8, 0, 1));
      o.position.z += pull * 0.98;
      const dist = Math.max(4.1, 2.6 / viewport.aspect);
      const to = new T.Vector3(0, 0, -dist).applyQuaternion(camera.quaternion).add(camera.position);
      o.position.lerp(to, fly);
      o.position.y += 0.19 * Math.sin(Math.PI * fly);
      o.quaternion.slerp(camera.quaternion, fly);
      o.rotateY(-0.32 * Math.sin(fly * Math.PI));
    }
  });
  return (
    <group ref={node} name={"volume-" + index} position={position} rotation={[-0.047, rest, 0]}>
      <RoundedBox
        castShadow
        userData={{ pick: book.id }}
        args={[1.095, 1.635, 0.257]}
        radius={0.023}
        smoothness={1}
      >
        <meshStandardMaterial color="#e8c68c" roughness={0.9} />
      </RoundedBox>
      {[-1, 1].map((s) => (
        <RoundedBox
          key={s}
          args={[1.15, 1.703, 0.054]}
          position={[0, 0, s * 0.151]}
          radius={0.023}
          smoothness={2}
        >
          <meshStandardMaterial color={hides[book.cover]} roughness={0.48} bumpMap={hide} bumpScale={0.009} />
        </RoundedBox>
      ))}
      <RoundedBox args={[0.115, 1.7, 0.353]} radius={0.05} smoothness={2} position={[-0.53, 0, 0]}>
        <meshStandardMaterial color={hides[book.cover]} roughness={0.48} />
      </RoundedBox>
      <mesh position={[0, 0, 0.179]} userData={{ pick: book.id }}>
        <planeGeometry args={[1.117, 1.675]} />
        <meshStandardMaterial
          map={maps[0]}
          roughness={0.62}
          bumpMap={hide}
          bumpScale={0.019}
          emissiveMap={maps[0]}
          emissiveIntensity={0.19}
          emissive="white"
        />
      </mesh>
      <mesh userData={{ pick: book.id }} position={[-0.59, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[0.292, 1.67]} />
        <meshStandardMaterial map={maps[1]} roughness={0.53} />
      </mesh>
      <mesh position={[0.348, 0.712, 0.187]}>
        <boxGeometry args={[0.081, 0.26, 0.014]} />
        <meshStandardMaterial color={threads[book.bookmark]} />
      </mesh>
    </group>
  );
}
function Lamp({ light }) {
  const map = useMemo(glowMap, []);
  const profile = useMemo(
    () =>
      [
        [0.007, -0.29],
        [0.087, -0.278],
        [0.155, -0.235],
        [0.211, -0.165],
        [0.23, -0.068],
        [0.205, 0.037],
        [0.125, 0.17],
        [0.105, 0.23],
        [0.105, 0.3],
      ].map((p) => new T.Vector2(...p)),
    [],
  );
  const filament = useMemo(
    () =>
      new T.CatmullRomCurve3(
        [
          [-0.05, 0.21],
          [-0.098, -0.139],
          [-0.032, -0.02],
          [0, -0.155],
          [0.054, -0.023],
          [0.104, -0.14],
          [0.05, 0.21],
        ].map((p) => new T.Vector3(...p, 0)),
        false,
        "catmullrom",
        0.25,
      ),
    [],
  );
  useEffect(() => () => map.dispose(), [map]);
  return (
    <group position={[0, 3.045, 1.675]}>
      <mesh position={[0, 8.46, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 16, 16]} />
        <meshStandardMaterial color="#1e140e" />
      </mesh>
      {[
        [0.065, 0.63, 0.14],
        [0.1, 0.547, 0.044],
        [0.14, 0.416, 0.22],
        [0.157, 0.309, 0.063],
        [0.148, 0.264, 0.028],
      ].map(([r, y, h], i) => (
        <mesh key={i} position={[0, y, 0]}>
          <cylinderGeometry args={[r * 0.92, r, h, 36]} />
          <meshStandardMaterial color={i % 2 ? "#794420" : "#db994c"} metalness={0.55} roughness={0.35} />
        </mesh>
      ))}
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} position={[0, 0.35 + i * 0.026, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.133, 0.009, 8, 32]} />
          <meshStandardMaterial color="#69380e" />
        </mesh>
      ))}
      <mesh userData={{ pick: "lamp" }}>
        <latheGeometry args={[profile, 44]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          uniforms={{ power: { value: light ? 1 : 0.09 } }}
          vertexShader={`varying float rim;void main(){ vec4 v=modelViewMatrix*vec4(position,1.);rim=1.-abs(dot(normalize(normalMatrix*normal),normalize(-v.xyz)));gl_Position=projectionMatrix*v;}`}
          fragmentShader={`varying float rim;uniform float power;void main(){gl_FragColor=vec4(1.,.61+.32*rim,.27+.37*rim,(.23+.7*pow(rim,2.))*power+.23*pow(rim,2.));}`}
        />
      </mesh>
      <mesh>
        <tubeGeometry args={[filament, 72, 0.011, 8, false]} />
        <meshBasicMaterial color={light ? [6, 4, 1.8] : "#715333"} toneMapped={false} />
      </mesh>
      {light &&
        [0.81, 1.84, 4.9].map((s, i) => (
          <sprite key={s} position={[0, -0.04, 0.02]} scale={[s, s, 1]}>
            <spriteMaterial
              transparent
              map={map}
              blending={T.AdditiveBlending}
              depthWrite={false}
              opacity={[1, 0.47, 0.26][i]}
            />
          </sprite>
        ))}
    </group>
  );
}
function Dust() {
  const points = useMemo(() => {
    const a = [];
    for (let i = 0; i < 260; i++)
      a.push((Math.random() - 0.5) * 11, Math.random() * 7 - 3.1, Math.random() * 3);
    return new Float32Array(a);
  }, []);
  const cloud = useRef();
  useFrame((state, dt) => {
    if (!reduced()) cloud.current.rotation.z += Math.min(dt, 0.1) * 0.008;
  });
  return (
    <points ref={cloud}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[points, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.012} color="#ffe7b6" transparent opacity={0.43} depthWrite={false} />
    </points>
  );
}
function Controller({
  rig,
  api,
  books,
  onPick,
  onMove,
  onLamp,
  onReady,
  onZoom,
  onLost,
  paused,
  slow,
  software,
  compact,
}) {
  const { gl, camera, scene, invalidate } = useThree();
  const r = rig.current;
  r.invalidate = invalidate;
  useEffect(() => {
    const canvas = gl.domElement;
    const ray = new T.Raycaster();
    function pick(e) {
      const b = canvas.getBoundingClientRect();
      ray.setFromCamera(
        new T.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2),
        camera,
      );
      const objects = [];
      scene.traverse((o) => {
        if (o.userData.pick) objects.push(o);
      });
      return ray.intersectObjects(objects, false)[0]?.object.userData.pick;
    }
    const zoom = (k) => {
      r.goal.zoom = clamp(k, 0.78, 2.65);
      onZoom(Math.round(r.goal.zoom * 100));
      invalidate();
    };
    api.current = {
      zoomBy: (n) => zoom(r.goal.zoom + n),
      turn: (dx, dy) => {
        r.goal.yaw = clamp(r.goal.yaw + dx, -0.54, 0.54);
        r.goal.pitch = clamp(r.goal.pitch + dy, -0.17, 0.31);
        invalidate();
      },
      reset: () => {
        Object.assign(r.goal, home);
        zoom(1);
      },
      fly: (book, end, done) => {
        r.hover = null;
        r.book = book;
        r.anim?.kill();
        r.anim = gsap.to(r, {
          progress: end,
          duration: reduced() ? 0 : software ? 0.65 : end ? 1.15 : 0.92,
          ease: "none",
          onUpdate: invalidate,
          onComplete: () => {
            if (!end) r.book = null;
            invalidate();
            done?.();
          },
        });
      },
    };
    let down = null,
      span = 0;
    const pointers = new Map();
    const distance = () => {
      const [a, b] = pointers.values();
      return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    };
    const wheel = (e) => {
      e.preventDefault();
      if (!r.book) zoom(r.goal.zoom * Math.exp(-clamp(e.deltaY, -120, 120) * 0.0016));
    };
    function press(e) {
      if (r.book || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, e);
      if (pointers.size === 2) {
        down = null;
        r.drag = null;
        span = distance();
        return;
      }
      down = { x: e.clientX, y: e.clientY, id: pick(e), ...r.goal };
    }
    function move(e) {
      if (r.book) return;
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, e);
      if (pointers.size === 2) {
        const d = distance();
        if (span) zoom((r.goal.zoom * d) / span);
        span = d;
        return;
      }
      if (!down) {
        const hit = pick(e);
        canvas.style.cursor = hit ? "pointer" : "grab";
        if (r.hover !== hit) {
          r.hover = hit;
          invalidate();
        }
        return;
      }
      const dx = e.clientX - down.x,
        dy = e.clientY - down.y;
      if (!down.moved && Math.hypot(dx, dy) < 7) return;
      down.moved = true;
      canvas.style.cursor = "grabbing";
      if (down.id && down.id !== "lamp" && books.length > 1) {
        r.drag = down.id;
        r.shift = (dx * screenWidth(canvas)) / canvas.clientWidth / r.view.zoom;
        r.rise = (-dy * screenWidth(canvas)) / canvas.clientWidth / r.view.zoom;
      } else if (r.goal.zoom > 1.22 && !e.shiftKey) {
        const unit = screenWidth(canvas) / canvas.clientWidth / r.goal.zoom;
        r.goal.pan = clamp(down.pan - dx * unit, -3.6, 3.6);
        r.goal.lift = clamp((down.lift || 0) + dy * unit, -2.6, 2.65);
      } else {
        r.goal.yaw = clamp(down.yaw - dx * 0.003, -0.54, 0.54);
        r.goal.pitch = clamp(down.pitch + dy * 0.0025, -0.17, 0.31);
      }
      invalidate();
    }
    function up(e) {
      pointers.delete(e.pointerId);
      const d = down;
      down = null;
      canvas.style.cursor = "grab";
      if (e.type === "pointerup" && d) {
        if (!d.moved) {
          if (d.id === "lamp") onLamp();
          else if (d.id) onPick(d.id);
        } else if (r.drag) {
          const ps = places(books.length, compact),
            i = books.findIndex((b) => b.id === r.drag),
            p = ps[i];
          const nearest = ps
            .map(([x, y], index) => ({ index, d: Math.hypot(x - p[0] - r.shift, y - p[1] - r.rise) }))
            .sort((a, b) => a.d - b.d)[0];
          if (nearest.index !== i) onMove(r.drag, nearest.index);
        }
      }
      r.drag = r.hover = null;
      invalidate();
    }
    const events = {
      pointerdown: press,
      pointermove: move,
      pointerup: up,
      pointercancel: up,
      pointerleave: () => {
        r.hover = null;
        invalidate();
      },
      wheel,
      webglcontextlost: onLost,
    };
    for (const [type, fn] of Object.entries(events)) canvas.addEventListener(type, fn, { passive: false });
    invalidate();
    return () => {
      for (const [type, fn] of Object.entries(events)) canvas.removeEventListener(type, fn);
      api.current = null;
    };
  }, [books, gl, compact]);
  useEffect(() => {
    if (paused || reduced() || software) return;
    if (!slow) {
      invalidate();
      return;
    }
    const timer = setInterval(() => {
      if (!document.hidden) invalidate();
    }, 240);
    return () => clearInterval(timer);
  }, [paused, slow, software]);
  useFrame((state, delta) => {
    if (paused) return;
    const aspect = state.size.width / state.size.height;

    const speed = reduced() || software ? 1 : 1 - Math.exp(-Math.min(delta, 0.1) * 12);
    for (const key of Object.keys(r.view)) r.view[key] += (r.goal[key] - r.view[key]) * speed;
    const { yaw, pitch, zoom, pan, lift } = r.view;
    const distance = 1.14 + framing(state.size.width, state.size.height) / aspect / (0.61146 * zoom);
    if (metrics && gl.info.render.calls) {
      gl.domElement.dataset.stats = JSON.stringify({
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        textures: gl.info.memory.textures,
        geometries: gl.info.memory.geometries,
      });
    }
    const target = new T.Vector3(pan, 0.27 + lift, 0);
    camera.position.setFromSphericalCoords(distance, Math.PI / 2 - 0.063 - pitch, yaw).add(target);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    if (!r.ready) {
      r.ready = true;
      requestAnimationFrame(onReady);
    }
    if (
      !reduced() &&
      (!slow || r.drag || Object.keys(r.view).some((k) => Math.abs(r.goal[k] - r.view[k]) > 0.001))
    )
      invalidate();
  }, -1);
  return null;
}
function framing(w, h) {
  const aspect = w / h,
    narrow = aspect <= 0.8;
  return Math.max((narrow ? 9.2 : h < 720 ? 9.16 : 8.47) * aspect, narrow ? 6.06 : 10.64);
}
function screenWidth(c) {
  return framing(c.clientWidth, c.clientHeight);
}
function World(props) {
  const { light, books, slow, paused, compact } = props;
  const rig = useRef({ view: { ...home, lift: 0 }, goal: { ...home, lift: 0 }, progress: 0 });
  const [grain, hide] = useLoader(T.TextureLoader, ["./walnut.webp", "./hide.webp"]);
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.anisotropy = 4;
  const { scene } = useGLTF("./armillary.glb", false);
  const room = useMemo(
    () => makeRoom(grain, scene, books.length, compact),
    [grain, scene, books.length, compact],
  );
  useLayoutEffect(() => () => room.release(), [room]);
  useEffect(() => () => rig.current.anim?.kill(), []);
  const ps = places(books.length, compact);
  return (
    <>
      <color attach="background" args={["#100d0b"]} />
      <hemisphereLight args={["#ffe8bf", "#bd9c91", light ? 0.41 : 0.12]} />
      <pointLight
        position={[0, 3.04, 1.68]}
        intensity={light ? 31 : 0}
        color="#ffbd74"
        decay={2}
        distance={13}
      />
      <pointLight
        position={[0.4, 1.65, 4.5]}
        color="#ffe1b0"
        intensity={light ? (slow ? 23 : 12) : 1.6}
        decay={2}
        distance={13}
      />
      <directionalLight position={[-4, 3, 4]} color="#c4daff" intensity={light ? 0.28 : 0.19} />
      {!slow && (
        <spotLight
          castShadow
          position={[0.4, 3.04, 4.35]}
          color="#ffdaab"
          intensity={light ? 17 : 0}
          angle={1.17}
          penumbra={0.6}
          shadow-bias={-0.0004}
          shadow-normalBias={0.012}
          shadow-mapSize={[1024, 1024]}
        />
      )}
      <primitive object={room} />
      <Lamp light={light} />
      {light && <Dust />}
      {books.map((book, index) => (
        <Volume key={book.id} {...{ book, index, rig, hide }} position={ps[index]} />
      ))}
      <Controller rig={rig} {...props} />
      {!slow && (
        <EffectComposer multisampling={4} enableNormalPass={false}>
          <Bloom intensity={0.45} luminanceThreshold={1.15} mipmapBlur />
        </EffectComposer>
      )}
    </>
  );
}
export default function Scene(props) {
  return (
    <>
      <AssetProgress onAssets={props.onAssets} />
      <Canvas
        shadows={props.slow ? false : "percentage"}
        flat
        frameloop={props.paused ? "never" : "demand"}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        camera={{ fov: 34, near: 0.08, far: 64 }}
        dpr={props.slow ? 1 : [1, 1.6]}
      >
        <Suspense fallback={null}>
          <World {...props} />
        </Suspense>
      </Canvas>
    </>
  );
}
