import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const DEFAULT_MODEL_URL = null;

export class Avatar3D {
  constructor(containerId, modelUrl = DEFAULT_MODEL_URL) {
    this.containerId = containerId;
    this.modelUrl = modelUrl;
    this.container = null;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.model = null;
    this.morphTargetIndices = [];
    this.expression = 'idle';
    this.targetRotation = { x: 0, y: 0 };
    this.currentRotation = { x: 0, y: 0 };
    this.visible = false;
    this.active = false;
    this.fallback = null;
  }

  async init() {
    this.container = document.getElementById(this.containerId);
    if (!this.container) {
      throw new Error(`Avatar container not found: ${this.containerId}`);
    }

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 10);
    this.camera.position.set(0, 1.35, 2.6);
    this.scene.add(this.camera);

    const ambient = new THREE.AmbientLight(0xffffff, 0.95);
    this.scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 0.75);
    keyLight.position.set(1.2, 1.8, 1.8);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x88b5ff, 0.5);
    fillLight.position.set(-1.2, 1.2, 1.2);
    this.scene.add(fillLight);

    const backLight = new THREE.DirectionalLight(0xffffff, 0.3);
    backLight.position.set(0, 2.5, -1.8);
    this.scene.add(backLight);

    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setSize(this.container.clientWidth, 360);
    if ('outputColorSpace' in this.renderer) {
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    } else {
      this.renderer.outputEncoding = THREE.sRGBEncoding;
    }
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.setClearColor(0x000000, 0);
    this.container.appendChild(this.renderer.domElement);

    window.addEventListener('resize', this.onResize.bind(this));
    this.onResize();

    await this.loadModel();
    this.animate();
  }

  async loadModel() {
    if (!this.modelUrl) {
      this.setupFallbackModel();
      return;
    }

    const loader = new GLTFLoader();

    return new Promise((resolve) => {
      loader.load(
        this.modelUrl,
        (gltf) => {
          this.model = gltf.scene;
          this.model.position.set(0, -0.45, 0);
          this.model.rotation.y = 0.1;
          this.model.scale.setScalar(1.05);
          this.scene.add(this.model);

          this.findMorphTargets(this.model);
          if (this.morphTargetIndices.length === 0) {
            this.setupFallbackMouth();
          }
          resolve();
        },
        undefined,
        () => {
          this.setupFallbackModel();
          resolve();
        }
      );
    });
  }

  findMorphTargets(node) {
    node.traverse((child) => {
      if (child.isMesh && child.morphTargetInfluences && child.morphTargetDictionary) {
        const map = child.morphTargetDictionary;
        const keys = Object.keys(map);
        const candidates = ['mouthOpen', 'jawOpen', 'MouthOpen', 'JawOpen', 'viseme_aa', 'viseme_oh'];
        keys.forEach((key) => {
          if (candidates.includes(key)) {
            this.morphTargetIndices.push({ mesh: child, index: map[key] });
          }
        });
      }
    });
  }

  setupFallbackModel() {
    const headMaterial = new THREE.MeshStandardMaterial({
      color: 0xffe3cc,
      roughness: 0.72,
      metalness: 0.05,
    });

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 48, 48), headMaterial);
    head.position.set(0, 0, 0);

    const mouth = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.05, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x1f1f1f })
    );
    mouth.position.set(0, -0.18, 0.45);
    mouth.name = 'fallbackMouth';

    const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0x70b4ff, roughness: 0.8, metalness: 0 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 0.3, 6, 16), bodyMaterial);
    body.position.set(0, -0.7, 0);

    this.fallback = new THREE.Group();
    this.fallback.add(head, mouth, body);
    this.fallback.position.set(0, -0.3, 0);
    this.scene.add(this.fallback);
  }

  setupFallbackMouth() {
    // no-op for GLTF models without morph targets
  }

  setLipSync(value) {
    const weight = Math.min(Math.max(value, 0), 1);
    if (this.morphTargetIndices.length > 0) {
      this.morphTargetIndices.forEach((entry) => {
        entry.mesh.morphTargetInfluences[entry.index] = weight;
      });
    } else if (this.fallback) {
      const mouth = this.fallback.getObjectByName('fallbackMouth');
      if (mouth) {
        mouth.scale.y = 0.12 + weight * 0.6;
        mouth.position.y = -0.18 - weight * 0.02;
      }
    }
  }

  setExpression(state) {
    this.expression = state;
    if (state === 'listening') {
      this.targetRotation = { x: 0.04, y: 0.12 };
    } else if (state === 'speaking') {
      this.targetRotation = { x: 0.02, y: -0.04 };
    } else if (state === 'thinking') {
      this.targetRotation = { x: 0.08, y: 0.06 };
    } else {
      this.targetRotation = { x: 0, y: 0 }; 
    }
  }

  setVisible(visible) {
    this.visible = visible;
    if (this.container) {
      this.container.parentElement.classList.toggle('avatar-visible', visible);
    }
    if (!visible && this.renderer) {
      this.renderer.domElement.style.visibility = 'hidden';
    } else if (this.renderer) {
      this.renderer.domElement.style.visibility = 'visible';
    }
  }

  animate = () => {
    requestAnimationFrame(this.animate);

    if (!this.renderer || !this.scene || !this.camera) return;

    this.currentRotation.x += (this.targetRotation.x - this.currentRotation.x) * 0.08;
    this.currentRotation.y += (this.targetRotation.y - this.currentRotation.y) * 0.08;

    if (this.model) {
      this.model.rotation.x = this.currentRotation.x;
      this.model.rotation.y = this.currentRotation.y + 0.1;
    }
    if (this.fallback) {
      this.fallback.rotation.x = this.currentRotation.x * 0.8;
      this.fallback.rotation.y = this.currentRotation.y * 0.8;
    }

    this.renderer.render(this.scene, this.camera);
  }

  onResize() {
    if (!this.renderer || !this.camera || !this.container) return;
    const width = this.container.clientWidth;
    const height = Math.max(280, Math.round(width * 0.65));
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }
}
