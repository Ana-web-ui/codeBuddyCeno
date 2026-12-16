'use client';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * Mascote do CenoLab: a cenourinha em 3D.
 *
 * Hoje ela é montada em código (formas simples, sem arquivo externo).
 * Para usar um modelo feito no Blender, exporte um .glb, coloque em
 * `public/mascote/` e preencha CARROT_MODEL_URL (ou passe `modelUrl`).
 * Se o .glb tiver animações, a primeira é tocada em loop; senão ele ganha o
 * mesmo balanço leve da cenoura procedural. Veja docs/mascote-3d.md.
 */
export const CARROT_MODEL_URL: string | null = null;

const ORANGE = '#f47b20';
const ORANGE_DARK = '#d9611a';
const GREEN = '#5cb547';
const GREEN_DARK = '#3d9439';
const EYE = '#3b2417';
const CHEEK = '#ff9b85';

type Rig = {
    root: THREE.Object3D;
    leaves: THREE.Object3D[];
    eyes: THREE.Object3D[];
    mixer?: THREE.AnimationMixer;
};

/** Raio do corpo em cada altura (perfil girado pelo LatheGeometry). */
const profile = new THREE.SplineCurve([
    new THREE.Vector2(0.001, -1.08), new THREE.Vector2(0.12, -0.97), new THREE.Vector2(0.3, -0.66),
    new THREE.Vector2(0.46, -0.28), new THREE.Vector2(0.58, 0.1), new THREE.Vector2(0.64, 0.45),
    new THREE.Vector2(0.63, 0.7), new THREE.Vector2(0.53, 0.88), new THREE.Vector2(0.3, 0.99),
    new THREE.Vector2(0.001, 1.01),
]);
function radiusAt(y: number) {
    const points = profile.getPoints(80);
    for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i];
        if ((y - a.y) * (y - b.y) <= 0) return a.x + (b.x - a.x) * ((y - a.y) / (b.y - a.y || 1));
    }
    return 0;
}

function buildCarrot(): Rig {
    const root = new THREE.Group();
    const mat = (color: string, roughness = 0.55) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
    const orange = mat(ORANGE), orangeDark = mat(ORANGE_DARK, 0.7), eye = mat(EYE, 0.3);

    const body = new THREE.Mesh(new THREE.LatheGeometry(profile.getPoints(48), 48), orange);
    root.add(body);

    // Riscos da casca: arcos curtos de toro em volta do corpo, longe do rosto.
    for (const [y, start, arc] of [[-0.55, 2.4, 1.1], [-0.15, 3.6, 1.2], [0.05, 1.9, 0.8], [0.62, 3.9, 0.9], [-0.78, 4.6, 0.9]] as const) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(radiusAt(y) + 0.003, 0.014, 6, 20, arc), orangeDark);
        ring.rotation.set(Math.PI / 2, 0, start);
        ring.position.y = y;
        root.add(ring);
    }

    // Rosto na frente (+z).
    const faceZ = (y: number, x: number) => Math.sqrt(Math.max(radiusAt(y) ** 2 - x * x, 0));
    const eyes: THREE.Object3D[] = [];
    for (const side of [-1, 1]) {
        const x = 0.19 * side, y = 0.5;
        const pivot = new THREE.Group();
        pivot.position.set(x, y, faceZ(y, x) - 0.015);
        pivot.rotation.y = Math.atan2(x, faceZ(y, x));
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), eye);
        ball.scale.set(0.85, 1.1, 0.5);
        const shine = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), mat('#ffffff', 0.2));
        shine.position.set(0.022, 0.03, 0.03);
        pivot.add(ball, shine);
        root.add(pivot);
        eyes.push(pivot);

        const cx = 0.36 * side, cy = 0.34;
        const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.065, 20), new THREE.MeshBasicMaterial({ color: CHEEK, transparent: true, opacity: 0.85 }));
        cheek.position.set(cx, cy, faceZ(cy, cx) + 0.004);
        cheek.rotation.y = Math.atan2(cx, faceZ(cy, cx));
        cheek.scale.y = 0.7;
        root.add(cheek);
    }
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.017, 8, 20, Math.PI), eye);
    smile.rotation.z = Math.PI;
    smile.position.set(0, 0.37, faceZ(0.37, 0) - 0.005);
    root.add(smile);

    // Folhas: cada uma num pivô na base, para balançarem.
    const crown = new THREE.Group();
    crown.position.y = 0.97;
    root.add(crown);
    const leafGeometry = new THREE.SphereGeometry(1, 18, 14);
    leafGeometry.translate(0, 1, 0);
    const leaves: THREE.Object3D[] = [];
    for (const [tilt, turn, length, color] of [[0, 0, 0.66, GREEN], [-0.6, 0.3, 0.56, GREEN_DARK], [0.6, -0.3, 0.56, GREEN_DARK], [-0.35, 2.4, 0.46, GREEN], [0.35, -2.4, 0.46, GREEN]] as const) {
        const pivot = new THREE.Group();
        pivot.rotation.set(0, turn, tilt);
        const leaf = new THREE.Mesh(leafGeometry, mat(color, 0.6));
        leaf.scale.set(0.14, length / 2, 0.07);
        pivot.add(leaf);
        pivot.userData.baseTilt = tilt;
        crown.add(pivot);
        leaves.push(pivot);
    }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.08, 16), mat(GREEN_DARK));
    stem.position.y = 0.02;
    crown.add(stem);

    root.rotation.z = -0.08;
    return { root, leaves, eyes };
}

/** Coloca um modelo importado de pé, centrado e com altura ~2,6 como a procedural. */
function fitModel(object: THREE.Object3D) {
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
    const scale = 2.6 / (Math.max(size.y, size.x, size.z) || 1);
    object.scale.multiplyScalar(scale);
    object.position.sub(center.multiplyScalar(scale)).add(new THREE.Vector3(0, 0.2, 0));
}

function disposeTree(object: THREE.Object3D) {
    object.traverse(child => {
        const mesh = child as THREE.Mesh;
        mesh.geometry?.dispose();
        const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
        materials.forEach(material => material.dispose());
    });
}

export function CarrotMascot({ size = 64, modelUrl = CARROT_MODEL_URL, className, label = 'Cenourinha, mascote do CenoLab' }: {
    size?: number; modelUrl?: string | null; className?: string; label?: string;
}) {
    const host = useRef<HTMLSpanElement>(null);

    useEffect(() => {
        const element = host.current;
        if (!element) return;
        let renderer: THREE.WebGLRenderer;
        try {
            renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
        } catch {
            element.innerHTML = CARROT_SVG;
            return () => { element.innerHTML = ''; };
        }
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(size, size);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        element.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        scene.add(new THREE.HemisphereLight(0xfff6ea, 0xd8b89a, 2.1));
        const key = new THREE.DirectionalLight(0xffffff, 2.2);
        key.position.set(-2, 3, 4);
        scene.add(key);
        const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
        camera.position.set(0, 0.3, 5.9);
        camera.lookAt(0, 0.33, 0);

        const holder = new THREE.Group();
        scene.add(holder);
        let rig: Rig = buildCarrot();
        holder.add(rig.root);

        const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
        const timer = new THREE.Timer();
        let frame = 0, visible = true, disposed = false, hopStart = -10;

        const pose = (t: number) => {
            const hop = t - hopStart < 0.6 ? Math.sin(((t - hopStart) / 0.6) * Math.PI) : 0;
            holder.position.y = Math.sin(t * 2.1) * 0.05 + hop * 0.28;
            holder.rotation.y = Math.sin(t * 0.7) * 0.32 + hop * Math.PI * 0.35;
            rig.leaves.forEach((leaf, i) => { leaf.rotation.z = (leaf.userData.baseTilt as number) + Math.sin(t * 2.6 + i * 1.3) * 0.12; });
            // Pisca rápido a cada ~3,8 s.
            const blink = (t % 3.8) < 0.14 ? 0.12 : 1;
            rig.eyes.forEach(eye => { eye.scale.y = blink; });
        };
        const render = () => renderer.render(scene, camera);
        const tick = () => {
            frame = 0;
            if (disposed || !visible || motion.matches || document.hidden) return;
            timer.update();
            rig.mixer?.update(timer.getDelta());
            pose(timer.getElapsed());
            render();
            frame = requestAnimationFrame(tick);
        };
        const restart = () => {
            if (frame) cancelAnimationFrame(frame);
            frame = 0;
            if (motion.matches) { pose(0); rig.eyes.forEach(eye => { eye.scale.y = 1; }); render(); return; }
            timer.update();
            tick();
        };

        const observer = new IntersectionObserver(entries => { visible = entries.some(entry => entry.isIntersecting); if (visible) restart(); });
        observer.observe(element);
        const hop = () => { if (!motion.matches) hopStart = timer.getElapsed(); };
        element.addEventListener('pointerenter', hop);
        motion.addEventListener('change', restart);
        document.addEventListener('visibilitychange', restart);
        restart();

        if (modelUrl) {
            import('three/examples/jsm/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader().loadAsync(modelUrl)).then(gltf => {
                if (disposed) { disposeTree(gltf.scene); return; }
                fitModel(gltf.scene);
                const mixer = gltf.animations.length ? new THREE.AnimationMixer(gltf.scene) : undefined;
                if (mixer) mixer.clipAction(gltf.animations[0]).play();
                holder.remove(rig.root);
                disposeTree(rig.root);
                rig = { root: gltf.scene, leaves: [], eyes: [], mixer };
                holder.add(rig.root);
                restart();
            }).catch(error => console.warn('Mascote: não foi possível carregar o modelo, usando a cenoura procedural.', error));
        }

        return () => {
            disposed = true;
            if (frame) cancelAnimationFrame(frame);
            observer.disconnect();
            timer.dispose();
            element.removeEventListener('pointerenter', hop);
            motion.removeEventListener('change', restart);
            document.removeEventListener('visibilitychange', restart);
            disposeTree(scene);
            renderer.dispose();
            renderer.domElement.remove();
        };
    }, [size, modelUrl]);

    return <span ref={host} className={['carrot-mascot', className].filter(Boolean).join(' ')} role="img" aria-label={label}
        style={{ width: size, height: size }}/>;
}

/** Versão estática para quando o navegador não tem WebGL. */
const CARROT_SVG = `<svg width="100%" height="100%" viewBox="0 0 64 64" aria-hidden="true">
<path d="M32 16c-3-6-1-11 0-13 1 2 3 7 0 13Zm0 0c-6-3-9-7-10-10 4 0 8 3 10 10Zm0 0c6-3 9-7 10-10-4 0-8 3-10 10Z" fill="${GREEN}"/>
<path d="M32 15c9 0 13 6 12 14-1 10-7 22-12 31-5-9-11-21-12-31-1-8 3-14 12-14Z" fill="${ORANGE}"/>
<circle cx="27.5" cy="25" r="2" fill="${EYE}"/><circle cx="36.5" cy="25" r="2" fill="${EYE}"/>
<path d="M29 30q3 3 6 0" stroke="${EYE}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
<ellipse cx="24" cy="29.5" rx="2.2" ry="1.4" fill="${CHEEK}"/><ellipse cx="40" cy="29.5" rx="2.2" ry="1.4" fill="${CHEEK}"/></svg>`;
